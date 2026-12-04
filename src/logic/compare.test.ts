import { describe, expect, it } from 'vitest';
import { compare } from './compare';

// AC4 uses ground beef, South, October 2026: $6.32.
const AVG = 6.32;

describe('compare (AC4 thresholds)', () => {
  it('exactly 10% below is a Good deal', () => {
    expect(compare(AVG * 0.9, AVG)).toEqual({ percent: -10, label: 'good' });
  });
  it('9% below is About average', () => {
    expect(compare(AVG * 0.91, AVG)).toEqual({ percent: -9, label: 'about' });
  });
  it('10% above is Above average', () => {
    expect(compare(AVG * 1.1, AVG)).toEqual({ percent: 10, label: 'above' });
  });
  it('9% above is About average', () => {
    expect(compare(AVG * 1.09, AVG)).toEqual({ percent: 9, label: 'about' });
  });
  it('9.6% below shows 10% below and is a Good deal', () => {
    expect(compare(AVG * 0.904, AVG)).toEqual({ percent: -10, label: 'good' });
  });
  it('9.4% below stays About average', () => {
    expect(compare(AVG * 0.906, AVG)).toEqual({ percent: -9, label: 'about' });
  });
  it('rounds halves away from zero the same way both sides', () => {
    expect(compare(AVG * 0.905, AVG).percent).toBe(-10);
    expect(compare(AVG * 1.095, AVG).percent).toBe(10);
  });
  it('the same price is 0% and About average', () => {
    expect(compare(AVG, AVG)).toEqual({ percent: 0, label: 'about' });
  });
});
