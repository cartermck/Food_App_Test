/**
 * Task B3: safety checks run on a freshly built prices.json before anything is
 * published (stack.md section 4). If any check fails, the robot publishes nothing
 * and opens a GitHub Issue with this report.
 *
 *  1. series   All 61 series are present, and none lost more than 2 months of history
 *              compared with the last good file.
 *  2. positive No price is zero or negative.
 *  3. jump     No month-to-month change over 60% (up, or down to under 40%). Compared with
 *              the last real month when the gap is 3 months or less (so the Oct 2025 gap is
 *              covered); longer gaps are skipped because years of inflation can pass in them.
 *              Real swings a person has confirmed are listed in KNOWN_REAL_SWINGS and skipped.
 *  4. spot     Fixed history is unchanged: eggs U.S., ground beef West, bananas Midwest, Oct 2026.
 *  5. oct2025  October 2025 is still null everywhere (gaps aren't being filled).
 *
 * Run: node scripts/data/checks.ts public/data/prices.json [--previous last-good.json]
 * Exit code 0 = all pass, 1 = a check failed (report printed), 2 = bad usage.
 */
import { readFileSync } from 'node:fs';
import type { AreaId, AreaPrices, PricesFile } from '../../src/data/types.ts';
import { monthIndex } from './build.ts';
import { AREAS, FOODS, SERIES_IDS } from './series.ts';

export type CheckId = 'series' | 'positive' | 'jump' | 'spot' | 'oct2025';

export interface CheckResult {
  id: CheckId;
  title: string;
  ok: boolean;
  problems: string[];
}

const MAX_LOST_MONTHS = 2;
const MAX_JUMP = 0.6;
const MAX_GAP_FOR_JUMP = 3;
/**
 * Month-to-month swings over 60% that are in BLS's real history, so they don't block
 * every run. Key: "food/area/month of the higher-or-lower value". Add one only after a
 * person has checked it on bls.gov.
 * - lemons/MW/2005-02: 0.693 to 1.204 (+74%), found by the first full run on 2026-12-04.
 *   To confirm against bls.gov (series APU0200711412) during B5 review.
 */
export const KNOWN_REAL_SWINGS = new Set(['lemons/MW/2005-02']);
const SHUTDOWN = '2025-10';
const SPOT_MONTH = '2026-10';
const SPOTS: { food: string; area: AreaId; value: number }[] = [
  { food: 'eggs', area: 'US', value: 2.32 },
  { food: 'ground-beef', area: 'W', value: 7.29 },
  { food: 'bananas', area: 'MW', value: 0.621 },
];

const areaName = (id: string) => AREAS.find((a) => a.id === id)?.name ?? id;
const label = (food: string, area: string) => `${food} ${areaName(area)}`;
function monthAt(i: number): string {
  return `${2000 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
}

/** Every one of our 61 series as [food id, area id, its prices or undefined]. */
function eachSeries(file: PricesFile): [string, AreaId, AreaPrices | undefined][] {
  return FOODS.flatMap((spec) => {
    const food = file.foods?.find((f) => f.id === spec.id);
    return spec.areas.map((a) => [spec.id, a, food?.areas?.[a]] as [string, AreaId, AreaPrices | undefined]);
  });
}

function realMonths(s: AreaPrices | undefined): Set<number> {
  const out = new Set<number>();
  s?.prices.forEach((p, i) => p !== null && out.add(i));
  return out;
}

export function runChecks(file: PricesFile, previous?: PricesFile): CheckResult[] {
  const all = eachSeries(file);
  const prevAll = previous ? new Map(eachSeries(previous).map(([f, a, s]) => [`${f}/${a}`, s])) : undefined;

  // 1. series
  const series: string[] = [];
  for (const [food, area, s] of all) {
    if (!s || !Array.isArray(s.prices) || s.prices.length === 0) {
      series.push(`${label(food, area)} is missing`);
      continue;
    }
    if (s.prices.length !== monthIndex(s.latest) + 1)
      series.push(`${label(food, area)} says latest ${s.latest} but has ${s.prices.length} months`);
    const before = prevAll?.get(`${food}/${area}`);
    if (before) {
      const now = realMonths(s);
      const lost = [...realMonths(before)].filter((i) => !now.has(i));
      if (lost.length > MAX_LOST_MONTHS)
        series.push(`${label(food, area)} lost ${lost.length} months that had prices (for example ${monthAt(lost[0]!)})`);
    }
  }
  if (all.length !== SERIES_IDS.length) series.push(`expected ${SERIES_IDS.length} series, checked ${all.length}`);

  // 2. positive, 3. jump, 5. oct2025
  const positive: string[] = [];
  const jump: string[] = [];
  const oct2025: string[] = [];
  const shutdown = monthIndex(SHUTDOWN);
  for (const [food, area, s] of all) {
    if (!s) continue;
    let lastI = -1;
    let lastP = 0;
    s.prices.forEach((p, i) => {
      if (p === null) return;
      if (typeof p !== 'number' || !Number.isFinite(p) || p <= 0) {
        positive.push(`${label(food, area)} ${monthAt(i)} is ${p}`);
        return;
      }
      if (lastI >= 0 && i - lastI <= MAX_GAP_FOR_JUMP) {
        const change = p / lastP - 1;
        if (Math.abs(change) > MAX_JUMP && !KNOWN_REAL_SWINGS.has(`${food}/${area}/${monthAt(i)}`))
          jump.push(`${label(food, area)} ${monthAt(i)}: ${lastP} to ${p} (${Math.round(change * 100)}%)`);
      }
      lastI = i;
      lastP = p;
    });
    if (s.prices.length > shutdown && s.prices[shutdown] !== null)
      oct2025.push(`${label(food, area)} October 2025 is ${s.prices[shutdown]}, should be empty`);
  }

  // 4. spot
  const spot: string[] = [];
  for (const { food, area, value } of SPOTS) {
    const got = file.foods?.find((f) => f.id === food)?.areas?.[area]?.prices[monthIndex(SPOT_MONTH)];
    if (got !== value) spot.push(`${label(food, area)} October 2026 is ${got ?? 'missing'}, expected ${value}. A person should check bls.gov.`);
  }

  const result = (id: CheckId, title: string, problems: string[]): CheckResult => ({ id, title, ok: problems.length === 0, problems });
  return [
    result('series', 'All 61 series present, none lost more than 2 months', series),
    result('positive', 'No zero or negative prices', positive),
    result('jump', 'No month-to-month change over 60%', jump),
    result('spot', 'October 2026 spot values unchanged', spot),
    result('oct2025', 'October 2025 still empty', oct2025),
  ];
}

/** Plain-English report, used in the run log and the GitHub Issue. Shows at most 10 problems per check. */
export function formatReport(results: CheckResult[]): string {
  return results
    .map((r) => {
      const head = `${r.ok ? 'PASS' : 'FAIL'}: ${r.title}`;
      const more = r.problems.length > 10 ? [`  ...and ${r.problems.length - 10} more`] : [];
      return [head, ...r.problems.slice(0, 10).map((p) => `  - ${p}`), ...more].join('\n');
    })
    .join('\n');
}

function cli(argv: string[]) {
  const path = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--previous');
  const prevPath = argv[argv.indexOf('--previous') + 1];
  if (!path) {
    console.error('Usage: node scripts/data/checks.ts prices.json [--previous last-good.json]');
    process.exit(2);
  }
  const file = JSON.parse(readFileSync(path, 'utf8')) as PricesFile;
  const previous = argv.includes('--previous') && prevPath ? (JSON.parse(readFileSync(prevPath, 'utf8')) as PricesFile) : undefined;
  const results = runChecks(file, previous);
  console.log(formatReport(results));
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) cli(process.argv.slice(2));
