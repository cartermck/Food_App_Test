import { describe, expect, it } from 'vitest';
import { changes, lastPublished, yearRange } from './history';
import { monthIndex } from './months';
import { flat, food } from './test-data';

describe('lastPublished', () => {
  it('finds the newest month with a price', () => {
    expect(lastPublished([1, 2, null, 3, null, null])).toBe(3);
  });
  it('is null when nothing is published', () => {
    expect(lastPublished([null, null])).toBeNull();
    expect(lastPublished([])).toBeNull();
  });
});

describe('yearRange', () => {
  it('gives the low and high of the 12 months ending at the month, skipping blanks', () => {
    const p = flat('2026-10', 2);
    p.prices[monthIndex('2026-03')] = 1.5;
    p.prices[monthIndex('2026-06')] = 3.25;
    p.prices[monthIndex('2025-10')] = null;
    // Outside the window: ignored.
    p.prices[monthIndex('2025-10') - 1] = 0.5;
    expect(yearRange(p.prices, monthIndex('2026-10'))).toEqual({ low: 1.5, high: 3.25 });
  });
  it('is null if no month in the window has a price', () => {
    expect(yearRange([null, null, null], 2)).toBeNull();
  });
});

describe('changes', () => {
  it('Year-ago change for October 2026 is null (October 2025 missing)', () => {
    const c = changes(food('eggs').areas.US!.prices);
    expect(c?.month).toBe(monthIndex('2026-10'));
    expect(c?.price).toBe(2.32);
    expect(c?.sinceYear).toBeNull();
  });

  it('gives the change since last month in dollars and percent', () => {
    const p = flat('2026-10', 2);
    p.prices[monthIndex('2026-09')] = 2.5;
    p.prices[monthIndex('2026-10')] = 2;
    p.prices[monthIndex('2025-10')] = 1.6;
    const c = changes(p.prices)!;
    expect(c.sinceMonth!.dollars).toBeCloseTo(-0.5, 9);
    expect(c.sinceMonth!.percent).toBeCloseTo(-20, 9);
    expect(c.sinceYear!.dollars).toBeCloseTo(0.4, 9);
    expect(c.sinceYear!.percent).toBeCloseTo(25, 9);
  });

  it('is null for last month when that month is missing', () => {
    const p = flat('2026-10', 2, ['2026-09']);
    expect(changes(p.prices)!.sinceMonth).toBeNull();
  });

  it('uses the newest published month when the list ends in blanks', () => {
    const c = changes([1, 2, 4, null])!;
    expect(c.month).toBe(2);
    expect(c.sinceMonth!.dollars).toBe(2);
  });

  it('is null when nothing is published', () => {
    expect(changes([null])).toBeNull();
  });
});
