import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPricesFile, keepUpdatedIfUnchanged, monthIndex, parseBlsTable, serialize } from './build.ts';
import { FOODS, SERIES_IDS, STATES } from './series.ts';
import type { PricesFile } from '../../src/data/types.ts';

const fixture = (name: string) => readFileSync(resolve(__dirname, 'fixtures', name), 'utf8');
const seriesText = fixture('ap.series.sample');
const dataText = fixture('ap.data.sample');
const UPDATED = '2026-11-10T12:00:00.000Z';

function build() {
  return buildPricesFile({ seriesText, dataTexts: [dataText], updated: UPDATED });
}
function at(file: PricesFile, food: string, area: string, month: string) {
  const f = file.foods.find((x) => x.id === food);
  return f?.areas[area as keyof typeof f.areas]?.prices[monthIndex(month)];
}

describe('series list (stack.md section 5)', () => {
  it('has exactly 61 distinct series', () => {
    expect(SERIES_IDS).toHaveLength(61);
    expect(new Set(SERIES_IDS).size).toBe(61);
  });
  it('builds ids as APU + area code + item code', () => {
    expect(SERIES_IDS).toContain('APU0000708111');
    expect(SERIES_IDS).toContain('APU0300708111');
    expect(SERIES_IDS).not.toContain('APU0400708111'); // eggs: U.S. and South only
    expect(SERIES_IDS).toContain('APU0400FF1101');
  });
  it('maps 50 states + DC to a region', () => {
    expect(Object.keys(STATES)).toHaveLength(51);
    expect(STATES.GA).toBe('S');
  });
});

describe('parseBlsTable', () => {
  it('reads tab-separated rows by header name and trims padding', () => {
    const rows = parseBlsTable(dataText);
    expect(rows[0]).toEqual({ series_id: 'APU0000708111', year: '1999', period: 'M12', value: '0.910', footnote_codes: '' });
  });
  it('handles Windows line endings and a trailing blank line', () => {
    const rows = parseBlsTable('series_id\tyear\r\nAPU1\t2000\r\n\r\n');
    expect(rows).toEqual([{ series_id: 'APU1', year: '2000' }]);
  });
});

describe('buildPricesFile on real-layout extracts', () => {
  it('writes the header and the 15 foods in contract order', () => {
    const { file } = build();
    expect(file.schema).toBe(1);
    expect(file.start).toBe('2000-01');
    expect(file.updated).toBe(UPDATED);
    expect(file.areas.map((a) => a.id)).toEqual(['US', 'NE', 'MW', 'S', 'W']);
    expect(file.foods.map((f) => f.id)).toEqual(FOODS.map((f) => f.id));
    expect(Object.keys(file.states)).toHaveLength(51);
  });

  it('has the October 2026 spot values', () => {
    const { file } = build();
    expect(at(file, 'eggs', 'US', '2026-10')).toBe(2.32);
    expect(at(file, 'ground-beef', 'W', '2026-10')).toBe(7.29);
    expect(at(file, 'bananas', 'MW', '2026-10')).toBe(0.621);
  });

  it('starts every list at January 2000 and drops older months', () => {
    const { file } = build();
    expect(at(file, 'eggs', 'US', '2000-01')).toBe(0.89);
    const eggs = file.foods.find((f) => f.id === 'eggs')!.areas.US!;
    expect(eggs.latest).toBe('2026-10');
    expect(eggs.prices).toHaveLength(monthIndex('2026-10') + 1);
  });

  it('stores October 2025 as null, never 0', () => {
    const { file } = build();
    expect(at(file, 'eggs', 'US', '2025-10')).toBeNull();
    expect(at(file, 'ground-beef', 'W', '2025-10')).toBeNull();
  });

  it('turns "-" cells, blank cells and months with no row into null, never 0', () => {
    const { file } = build();
    expect(at(file, 'eggs', 'S', '2026-09')).toBeNull(); // blank cell
    expect(at(file, 'eggs', 'US', '2010-06')).toBeNull(); // no row at all
    for (const food of file.foods)
      for (const area of Object.values(food.areas)) expect(area!.prices).not.toContain(0);
  });

  it('ends a stopped or behind series at its last real month', () => {
    const { file } = build();
    const bread = file.foods.find((f) => f.id === 'bread')!.areas.NE!;
    expect(bread.latest).toBe('2026-04');
    expect(bread.prices).toHaveLength(monthIndex('2026-04') + 1);
    expect(bread.prices.at(-1)).toBe(2.05);
  });

  it('keeps null before a late start (chicken breast before 2006)', () => {
    const { file } = build();
    expect(at(file, 'chicken-breast', 'US', '2005-12')).toBeNull();
    expect(at(file, 'chicken-breast', 'US', '2006-01')).toBe(2.89);
  });

  it('keeps only our 61 series (regional coffee and flour are dropped)', () => {
    const { file } = build();
    const coffee = file.foods.find((f) => f.id === 'coffee')!;
    expect(Object.keys(coffee.areas)).toEqual([]); // U.S. coffee isn't in this extract
    expect(JSON.stringify(file)).not.toContain('0.56');
  });

  it('lists areas only where BLS has data, and reports which of the 61 series are missing', () => {
    const { file, missing } = build();
    const eggs = file.foods.find((f) => f.id === 'eggs')!;
    expect(Object.keys(eggs.areas)).toEqual(['US', 'S']);
    expect(missing).toContain('APU0000717311');
    expect(missing).not.toContain('APU0000708111');
    expect(missing).toHaveLength(61 - 6);
  });

  it('ignores the annual average period M13 and later data files win on duplicates', () => {
    const extra = 'series_id\tyear\tperiod\tvalue\tfootnote_codes\nAPU0000708111\t2026\tM13\t9.999\t\nAPU0000708111\t2026\tM09\t2.460\t\n';
    const { file } = buildPricesFile({ seriesText, dataTexts: [dataText, extra], updated: UPDATED });
    expect(at(file, 'eggs', 'US', '2026-09')).toBe(2.46);
    expect(JSON.stringify(file)).not.toContain('9.999');
  });

  it('rejects a data file without the expected columns', () => {
    expect(() => buildPricesFile({ seriesText, dataTexts: ['<html>Access Denied</html>\n'], updated: UPDATED })).toThrow(/columns/);
  });
});

describe('running twice', () => {
  it('gives the identical file', () => {
    expect(serialize(build().file)).toBe(serialize(build().file));
  });
  it('keeps the old "updated" time when no numbers changed, and sets a new one when they did', () => {
    const first = build().file;
    const rerun = buildPricesFile({ seriesText, dataTexts: [dataText], updated: '2026-12-01T00:00:00.000Z' }).file;
    expect(keepUpdatedIfUnchanged(rerun, serialize(first)).updated).toBe(UPDATED);
    const changed = buildPricesFile({
      seriesText,
      dataTexts: [dataText, 'series_id\tyear\tperiod\tvalue\nAPU0200711211\t2026\tM10\t0.640\n'],
      updated: '2026-12-01T00:00:00.000Z',
    }).file;
    expect(keepUpdatedIfUnchanged(changed, serialize(first)).updated).toBe('2026-12-01T00:00:00.000Z');
    expect(keepUpdatedIfUnchanged(changed, undefined).updated).toBe('2026-12-01T00:00:00.000Z');
  });
});
