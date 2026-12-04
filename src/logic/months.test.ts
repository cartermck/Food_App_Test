import { describe, expect, it } from 'vitest';
import { monthIndex, monthName, monthOfIndex, todayIndex } from './months';

describe('months', () => {
  it('counts months from January 2000', () => {
    expect(monthIndex('2000-01')).toBe(0);
    expect(monthIndex('2026-10')).toBe(321);
  });
  it('turns an index back into YYYY-MM', () => {
    expect(monthOfIndex(321)).toBe('2026-10');
    expect(monthOfIndex(0)).toBe('2000-01');
  });
  it('names a month in full', () => {
    expect(monthName(monthIndex('2026-09'))).toBe('September 2026');
    expect(monthName(monthIndex('2025-10'))).toBe('October 2025');
  });
  it('finds the viewer\'s current month', () => {
    expect(todayIndex(new Date(2026, 11, 4))).toBe(monthIndex('2026-12'));
  });
});
