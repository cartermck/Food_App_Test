import { describe, expect, it } from 'vitest';
import { compare } from './compare';

// AC4 uses ground beef, South, October 2026: $6.32.
const AVG = 6.32;

// Spec section 5, rounding (updated 2026-12-04): round both prices to the cent first,
// then the percent from those shown prices to a whole number. The label follows that.
describe('compare (AC4 thresholds, from the prices as shown)', () => {
  it('exactly 10% below is a Good deal', () => {
    expect(compare(AVG * 0.9, AVG)).toEqual({ percent: -10, label: 'good', direction: 'below' });
  });
  it('9% below is About average', () => {
    expect(compare(AVG * 0.91, AVG)).toEqual({ percent: -9, label: 'about', direction: 'below' });
  });
  it('10% above is Above average', () => {
    expect(compare(AVG * 1.1, AVG)).toEqual({ percent: 10, label: 'above', direction: 'above' });
  });
  it('9% above is About average', () => {
    expect(compare(AVG * 1.09, AVG)).toEqual({ percent: 9, label: 'about', direction: 'above' });
  });
  it('9.6% below shows 10% below and is a Good deal', () => {
    expect(compare(AVG * 0.904, AVG)).toEqual({ percent: -10, label: 'good', direction: 'below' });
  });
  it('AC4: bananas $0.56/lb against $0.62 show 10% below and Good deal', () => {
    expect(compare(0.56, 0.62)).toEqual({ percent: -10, label: 'good', direction: 'below' });
  });
  it('uses the cent-rounded average: Midwest bananas $0.621 shows as $0.62', () => {
    expect(compare(0.56, 0.621)).toEqual({ percent: -10, label: 'good', direction: 'below' });
  });
  it('uses the cent-rounded price: $1.68 for 3 lb is $0.56 per lb', () => {
    expect(compare(1.68 / 3, 0.62).percent).toBe(-10);
  });
  it('9.4% below stays About average', () => {
    expect(compare(5.73, AVG)).toEqual({ percent: -9, label: 'about', direction: 'below' });
  });
  it('rounds halves away from zero the same way both sides', () => {
    expect(compare(1.81, 2).percent).toBe(-10);
    expect(compare(2.19, 2).percent).toBe(10);
  });
  it('equal shown prices match', () => {
    expect(compare(AVG, AVG)).toEqual({ percent: 0, label: 'about', direction: 'equal' });
    expect(compare(6.3249, 6.316)).toEqual({ percent: 0, label: 'about', direction: 'equal' });
  });
  it('different prices that round to 0% keep their direction', () => {
    expect(compare(7.28, 7.29)).toEqual({ percent: 0, label: 'about', direction: 'below' });
    expect(compare(7.3, 7.29)).toEqual({ percent: 0, label: 'about', direction: 'above' });
  });
});
