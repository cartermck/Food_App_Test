/**
 * Task B2: turn BLS average-price text files into public/data/prices.json
 * (the data contract in build-plan.md section 3 / src/data/types.ts).
 *
 * Inputs are BLS's own files, read from disk:
 *   ap.series           list of all average-price series (used to report which of ours are missing)
 *   ap.data.3.Food      monthly values for every food series (more data files can be given; later ones win)
 *
 * Rules: keep only the 61 series in series.ts; every list starts January 2000;
 * "-", blank and absent months are null, never 0; a list ends at its last real month.
 *
 * Run: node scripts/data/build.ts --series ap.series --data ap.data.3.Food [--data more] [--out public/data/prices.json]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { AreaId, AreaPrices, Food, PricesFile, YearMonth } from '../../src/data/types.ts';
import { AREAS, FOODS, SERIES_IDS, START, STATES, seriesId } from './series.ts';

const [START_YEAR, START_MONTH] = START.split('-').map(Number) as [number, number];

/** Months from the file's start (January 2000) to a "YYYY-MM" month. */
export function monthIndex(month: YearMonth): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return (y - START_YEAR) * 12 + (m - START_MONTH);
}

function monthAt(index: number): YearMonth {
  const total = START_YEAR * 12 + (START_MONTH - 1) + index;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Reads a BLS tab-separated file into rows keyed by its header names, with padding trimmed. */
export function parseBlsTable(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = (lines[0] ?? '').split('\t').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split('\t');
    const row: Record<string, string> = {};
    header.forEach((h, i) => (row[h] = (cells[i] ?? '').trim()));
    return row;
  });
}

function requireColumns(rows: Record<string, string>[], text: string, cols: string[], what: string) {
  const header = (text.split(/\r?\n/)[0] ?? '').split('\t').map((h) => h.trim());
  const lacking = cols.filter((c) => !header.includes(c));
  if (lacking.length) throw new Error(`${what} is missing columns: ${lacking.join(', ')}. Is it really a BLS file?`);
  return rows;
}

/** A BLS value cell as a price, or null for "-", blank or anything that isn't a number. */
function toPrice(cell: string): number | null {
  if (!/^\d*\.?\d+$/.test(cell)) return null;
  return Number(cell);
}

export interface BuildInput {
  seriesText: string;
  dataTexts: string[];
  /** ISO time to write as `updated`. */
  updated: string;
}

export interface BuildResult {
  file: PricesFile;
  /** Which of our 61 series had no usable value since 2000 (also flagged if absent from ap.series). */
  missing: string[];
}

export function buildPricesFile({ seriesText, dataTexts, updated }: BuildInput): BuildResult {
  const ours = new Set(SERIES_IDS);
  const listed = new Set(
    requireColumns(parseBlsTable(seriesText), seriesText, ['series_id'], 'Series file').map((r) => r.series_id),
  );

  // series id -> month index -> price (null kept so a later file can blank a month too)
  const values = new Map<string, Map<number, number | null>>();
  for (const text of dataTexts) {
    const rows = requireColumns(parseBlsTable(text), text, ['series_id', 'year', 'period', 'value'], 'Data file');
    for (const r of rows) {
      const id = r.series_id!;
      if (!ours.has(id)) continue;
      const m = /^M(0[1-9]|1[0-2])$/.exec(r.period!); // skips M13 (annual average)
      if (!m || !/^\d{4}$/.test(r.year!)) continue;
      const i = monthIndex(`${r.year}-${m[1]}`);
      if (i < 0) continue;
      if (!values.has(id)) values.set(id, new Map());
      values.get(id)!.set(i, toPrice(r.value!));
    }
  }

  const missing: string[] = [];
  const foods: Food[] = FOODS.map((spec) => {
    const areas: Partial<Record<AreaId, AreaPrices>> = {};
    for (const areaId of spec.areas) {
      const id = seriesId(spec.item, areaId);
      const byMonth = values.get(id);
      let last = -1;
      for (const [i, p] of byMonth ?? []) if (p !== null && i > last) last = i;
      if (last < 0 || !listed.has(id)) {
        missing.push(id);
        if (last < 0) continue;
      }
      const prices: (number | null)[] = [];
      for (let i = 0; i <= last; i++) prices.push(byMonth!.get(i) ?? null);
      areas[areaId] = { latest: monthAt(last), prices };
    }
    return { id: spec.id, name: spec.name, blsName: spec.blsName, item: spec.item, unit: spec.unit, areas };
  });

  return {
    file: { schema: 1, updated, start: START, areas: AREAS, states: STATES, foods },
    missing,
  };
}

/** The exact text written to disk: compact JSON plus a newline. Same input, same bytes. */
export function serialize(file: PricesFile): string {
  return JSON.stringify(file) + '\n';
}

/** `updated` means "when the numbers last changed": keep the previous time if nothing else differs. */
export function keepUpdatedIfUnchanged(next: PricesFile, previousText: string | undefined): PricesFile {
  if (!previousText) return next;
  try {
    const prev = JSON.parse(previousText) as PricesFile;
    const same = serialize({ ...next, updated: prev.updated }) === serialize(prev);
    return same ? { ...next, updated: prev.updated } : next;
  } catch {
    return next;
  }
}

function cli(argv: string[]) {
  const take = (flag: string) => argv.flatMap((a, i) => (a === flag && argv[i + 1] ? [argv[i + 1]!] : []));
  const [seriesPath] = take('--series');
  const dataPaths = take('--data');
  const out = take('--out')[0] ?? 'public/data/prices.json';
  if (!seriesPath || dataPaths.length === 0) {
    console.error('Usage: node scripts/data/build.ts --series ap.series --data ap.data.3.Food [--data more] [--out file]');
    process.exit(2);
  }
  const { file, missing } = buildPricesFile({
    seriesText: readFileSync(seriesPath, 'utf8'),
    dataTexts: dataPaths.map((p) => readFileSync(p, 'utf8')),
    updated: new Date().toISOString(),
  });
  const previous = existsSync(out) ? readFileSync(out, 'utf8') : undefined;
  const text = serialize(keepUpdatedIfUnchanged(file, previous));
  if (text === previous) console.log(`No change: ${out}`);
  else {
    writeFileSync(out, text);
    console.log(`Wrote ${out} (${text.length} bytes)`);
  }
  if (missing.length) console.log(`Missing ${missing.length} of ${SERIES_IDS.length} series: ${missing.join(', ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) cli(process.argv.slice(2));
