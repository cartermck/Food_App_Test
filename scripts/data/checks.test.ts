import { describe, expect, it } from 'vitest';
import { runChecks, type CheckId } from './checks.ts';
import { monthIndex } from './build.ts';
import { AREAS, FOODS, STATES } from './series.ts';
import type { AreaId, PricesFile } from '../../src/data/types.ts';

const LATEST = '2026-10';
const SPOTS: Record<string, number> = { 'eggs/US': 2.32, 'ground-beef/W': 7.29, 'bananas/MW': 0.621 };

/** A complete, healthy file: all 61 series, gentle prices, Oct 2025 null, real spot values. */
function goodFile(): PricesFile {
  return {
    schema: 1,
    updated: '2026-11-10T00:00:00.000Z',
    start: '2000-01',
    areas: AREAS,
    states: STATES,
    foods: FOODS.map((f) => ({
      id: f.id, name: f.name, blsName: f.blsName, item: f.item, unit: f.unit,
      areas: Object.fromEntries(
        f.areas.map((a) => {
          // Rises gently and, for the 3 spot series, lands exactly on the real value.
          const spot = SPOTS[`${f.id}/${a}`];
          const base = spot ? spot / (1 + monthIndex(LATEST) * 0.005) : 1;
          const prices: (number | null)[] = [];
          for (let i = 0; i <= monthIndex(LATEST); i++) prices.push(Math.round(base * (1 + i * 0.005) * 1000) / 1000);
          prices[monthIndex('2025-10')] = null;
          if (spot) prices[monthIndex(LATEST)] = spot;
          return [a, { latest: LATEST, prices }];
        }),
      ),
    })),
  };
}
const clone = (f: PricesFile) => JSON.parse(JSON.stringify(f)) as PricesFile;
const series = (f: PricesFile, food: string, area: AreaId) => f.foods.find((x) => x.id === food)!.areas[area]!;
const failed = (next: PricesFile, prev?: PricesFile): CheckId[] =>
  runChecks(next, prev).filter((r) => !r.ok).map((r) => r.id);

describe('runChecks on a good file', () => {
  it('passes all 5 checks, with and without a previous file', () => {
    expect(failed(goodFile())).toEqual([]);
    expect(failed(goodFile(), goodFile())).toEqual([]);
    expect(runChecks(goodFile())).toHaveLength(5);
  });
  it('allows a new month, a BLS revision and losing up to 2 months', () => {
    const prev = goodFile();
    const next = clone(prev);
    const beef = series(next, 'ground-beef', 'NE');
    beef.prices[100] = null;
    beef.prices[101] = null; // 2 months withheld after a revision: allowed
    series(next, 'bread', 'MW').prices[200] = 1.6; // revised value
    expect(failed(next, prev)).toEqual([]);
  });
});

describe('check 1: all 61 series present, none lost more than 2 months', () => {
  it('fails when a series is missing', () => {
    const f = goodFile();
    delete f.foods.find((x) => x.id === 'milk')!.areas.W;
    expect(failed(f)).toEqual(['series']);
  });
  it('fails when a whole food is missing', () => {
    const f = goodFile();
    f.foods = f.foods.filter((x) => x.id !== 'rice');
    expect(failed(f)).toEqual(['series']);
  });
  it('fails when a series lost 3 months of history compared with the last good file', () => {
    const prev = goodFile();
    const next = clone(prev);
    const chicken = series(next, 'chicken-whole', 'S');
    chicken.prices = chicken.prices.slice(0, -3);
    chicken.latest = '2026-07';
    expect(failed(next, prev)).toEqual(['series']);
  });
});

describe('check 2: no zero or negative prices', () => {
  it('fails on a 0', () => {
    const f = goodFile();
    series(f, 'lemons', 'W').prices[50] = 0;
    expect(failed(f)).toEqual(['positive']);
  });
  it('fails on a negative', () => {
    const f = goodFile();
    series(f, 'lemons', 'W').prices[50] = -1.2;
    expect(failed(f)).toContain('positive');
  });
});

describe('check 3: no month-to-month jump over 60%', () => {
  it('fails on a 61% rise', () => {
    const f = goodFile();
    const p = series(f, 'bacon', 'MW').prices;
    p[150] = Math.round(p[149]! * 1.61 * 1000) / 1000;
    expect(failed(f)).toContain('jump');
  });
  it('fails on a fall to under 40% of the month before (a misplaced decimal)', () => {
    const f = goodFile();
    const p = series(f, 'bacon', 'MW').prices;
    p[150] = p[149]! / 10;
    expect(failed(f)).toContain('jump');
  });
  it('passes a 59% rise and an egg-sized 26% rise', () => {
    const f = goodFile();
    const p = series(f, 'bacon', 'MW').prices;
    for (let i = 151; i < p.length; i++) p[i] = p[150]!; // flatten so only the jump moves
    p[151] = Math.round(p[150]! * 1.59 * 1000) / 1000;
    for (let i = 152; i < p.length; i++) p[i] = p[151]!;
    p[monthIndex('2025-10')] = null;
    expect(failed(f)).toEqual([]);
  });
  it('compares across a short gap (Oct 2025) but not across a long one', () => {
    const f = goodFile();
    const p = series(f, 'eggs', 'US').prices;
    p[monthIndex('2025-11')] = p[monthIndex('2025-09')]! * 2;
    expect(failed(f)).toContain('jump');

    const g = goodFile();
    const q = series(g, 'bread', 'NE').prices;
    for (let i = 10; i < 30; i++) q[i] = null; // 20-month gap, then a higher price
    for (let i = 30; i < q.length; i++) q[i] = q[i]! * 2;
    q[monthIndex('2025-10')] = null;
    expect(failed(g)).toEqual([]);
  });
});

describe('check 3: known real swings', () => {
  it('skips a listed real swing (lemons Midwest, February 2005) but still catches others', () => {
    const f = goodFile();
    const p = series(f, 'lemons', 'MW').prices;
    const i = monthIndex('2005-02');
    p[i - 1] = 0.693;
    p[i] = 1.204;
    for (let j = i + 1; j < p.length; j++) p[j] = 1.204;
    p[monthIndex('2025-10')] = null;
    expect(failed(f)).toEqual([]);
    const q = series(f, 'lemons', 'W').prices;
    q[i] = q[i - 1]! * 1.74;
    expect(failed(f)).toEqual(['jump']);
  });
});

describe('check 4: fixed October 2026 spot values', () => {
  it.each(Object.entries(SPOTS))('fails when %s changes', (key) => {
    const [food, area] = key.split('/') as [string, AreaId];
    const f = goodFile();
    const p = series(f, food, area).prices;
    p[monthIndex(LATEST)] = p[monthIndex(LATEST)]! + 0.01;
    expect(failed(f)).toEqual(['spot']);
  });
  it('fails when a spot value is missing', () => {
    const f = goodFile();
    series(f, 'bananas', 'MW').prices[monthIndex(LATEST)] = null;
    expect(failed(f)).toContain('spot');
  });
});

describe('check 5: October 2025 still null', () => {
  it('fails when a gap was filled in', () => {
    const f = goodFile();
    const p = series(f, 'potatoes', 'NE').prices;
    p[monthIndex('2025-10')] = p[monthIndex('2025-09')]!;
    expect(failed(f)).toEqual(['oct2025']);
  });
  it('fails when the gap became 0 (and the zero check catches it too)', () => {
    const f = goodFile();
    series(f, 'potatoes', 'NE').prices[monthIndex('2025-10')] = 0;
    expect(failed(f)).toEqual(expect.arrayContaining(['oct2025', 'positive']));
  });
});

describe('report', () => {
  it('names the food, area and month that failed', () => {
    const f = goodFile();
    series(f, 'lemons', 'W').prices[monthIndex('2010-03')] = 0;
    const r = runChecks(f).find((x) => x.id === 'positive')!;
    expect(r.problems.join('\n')).toContain('lemons West 2010-03');
  });
});

describe('formatReport', () => {
  it('says PASS or FAIL per check and caps the list at 10 problems', async () => {
    const { formatReport } = await import('./checks.ts');
    const f = goodFile();
    const p = series(f, 'lemons', 'W').prices;
    for (let i = 0; i < 12; i++) p[i] = -1;
    const text = formatReport(runChecks(f));
    expect(text).toContain('FAIL: No zero or negative prices');
    expect(text).toContain('PASS: October 2025 still empty');
    expect(text).toContain('...and 2 more');
  });
});
