import { describe, expect, it } from 'vitest';
import { formatChange, missingMonths, rangeWindow, segments, toLineData, type Range } from './chart';
import { monthIndex } from './months';
import { flat, food } from './test-data';

const OCT_2026 = monthIndex('2026-10');

describe('rangeWindow', () => {
  const eggs = food('eggs');
  it.each<[Range, string]>([
    ['1Y', '2025-11'],
    ['5Y', '2021-11'],
    ['10Y', '2016-11'],
    ['All', '2000-01'],
  ])('AC8: %s starts at %s and ends at the newest month', (range, start) => {
    expect(rangeWindow(eggs, ['US'], range)).toEqual({ start: monthIndex(start), end: OCT_2026 });
  });

  it('chicken breast "All" starts in 2006, not 2000', () => {
    expect(rangeWindow(food('chicken-breast'), ['US'], 'All')!.start).toBe(monthIndex('2006-01'));
  });

  it('ends at the newest month of any area shown', () => {
    expect(rangeWindow(food('potatoes'), ['W'], '1Y')!.end).toBe(monthIndex('2026-09'));
    expect(rangeWindow(food('potatoes'), ['W', 'US'], '1Y')!.end).toBe(OCT_2026);
  });

  it('is null when no shown area has data', () => {
    expect(rangeWindow(food('eggs'), ['W'], '5Y')).toBeNull();
  });
});

describe('toLineData', () => {
  it('AC7: the eggs 5Y line has a break (blank point) at October 2025, never a 0', () => {
    const pts = toLineData(food('eggs').areas.US!.prices, monthIndex('2021-11'), OCT_2026);
    expect(pts).toHaveLength(60);
    expect(pts[0]!.time).toBe('2021-11-01');
    const oct25 = pts.find((p) => p.time === '2025-10-01')!;
    expect(oct25).toEqual({ time: '2025-10-01' });
    expect(pts.at(-1)).toEqual({ time: '2026-10-01', value: 2.32 });
    expect(pts.some((p) => 'value' in p && p.value === 0)).toBe(false);
  });

  it('chicken breast before 2006 has no points with a value', () => {
    const pts = toLineData(food('chicken-breast').areas.US!.prices, 0, OCT_2026);
    expect(pts.slice(0, 72).every((p) => !('value' in p))).toBe(true);
  });

  it('months past the end of a shorter list are blank', () => {
    const pts = toLineData(flat('2026-09', 1).prices, monthIndex('2026-09'), OCT_2026);
    expect(pts).toEqual([{ time: '2026-09-01', value: 1 }, { time: '2026-10-01' }]);
  });
});

describe('formatChange', () => {
  it('shows dollars and percent with a sign', () => {
    expect(formatChange({ dollars: 0.05, percent: 2.123 })).toBe('+$0.05 (+2.1%)');
    expect(formatChange({ dollars: -0.5, percent: -20 })).toBe('−$0.50 (−20.0%)');
  });
  it('shows no change without a sign', () => {
    expect(formatChange({ dollars: 0, percent: 0 })).toBe('$0.00 (0.0%)');
  });
});

describe('segments', () => {
  it('AC7: splits a line at missing months so the chart draws a real break', () => {
    const pts = toLineData([1, 2, null, 3, null, null, 4], 0, 6);
    expect(segments(pts)).toEqual([
      [{ time: '2000-01-01', value: 1 }, { time: '2000-02-01', value: 2 }],
      [{ time: '2000-04-01', value: 3 }],
      [{ time: '2000-07-01', value: 4 }],
    ]);
  });
  it('drops leading and trailing blanks', () => {
    expect(segments(toLineData([null, 1, null], 0, 2))).toEqual([[{ time: '2000-02-01', value: 1 }]]);
    expect(segments(toLineData([null], 0, 0))).toEqual([]);
  });
});

describe('missingMonths', () => {
  it('lists months with no price inside the window, after the first published month', () => {
    const eggs = food('eggs').areas.US!.prices;
    expect(missingMonths(eggs, monthIndex('2021-11'), OCT_2026)).toEqual([monthIndex('2025-10')]);
    expect(missingMonths(eggs, monthIndex('2025-11'), OCT_2026)).toEqual([]);
  });
  it('ignores the years before a food was first published', () => {
    expect(missingMonths(food('chicken-breast').areas.US!.prices, 0, monthIndex('2007-01'))).toEqual([]);
  });
});
