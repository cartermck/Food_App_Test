import { describe, expect, it } from 'vitest';
import { answerText, FINE_PRINT } from './answer';
import { monthIndex } from './months';
import type { Reference } from './reference';

const OCT_2026 = monthIndex('2026-10');
const southBeef: Reference = { area: 'S', month: OCT_2026, price: 3.4, note: { kind: 'none' }, stale: false };

describe('answerText (spec section 5, word for word)', () => {
  it('Normal answer', () => {
    const a = answerText({ unit: 'lb', perUnit: 2.99, ref: southBeef, range: { low: 2.9, high: 3.62 } });
    expect(a.label).toBe('good');
    expect(a.headline).toBe('Good deal.');
    expect(a.sentence).toBe('Your $2.99/lb is 12% below the South average ($3.40/lb) for October 2026. Past year: $2.90 to $3.62.');
    expect(a.notes).toEqual([]);
    expect(a.finePrint).toBe('Government averages mix all stores and brands. Organic or premium items will usually look expensive.');
    expect(FINE_PRINT).toBe(a.finePrint);
  });

  it('Below the 12-month low adds "Lower than any month in the past year."', () => {
    const a = answerText({ unit: 'lb', perUnit: 2.99, ref: southBeef, range: { low: 3.1, high: 3.62 } });
    expect(a.sentence).toBe(
      'Your $2.99/lb is 12% below the South average ($3.40/lb) for October 2026. Past year: $3.10 to $3.62. Lower than any month in the past year.',
    );
  });

  it('About average and Above average headlines', () => {
    expect(answerText({ unit: 'lb', perUnit: 3.4 * 1.05, ref: southBeef, range: null }).headline).toBe('About average.');
    const above = answerText({ unit: 'lb', perUnit: 3.4 * 1.2, ref: southBeef, range: null });
    expect(above.headline).toBe('Above average.');
    expect(above.sentence).toBe('Your $4.08/lb is 20% above the South average ($3.40/lb) for October 2026.');
  });

  it('the same price as the average', () => {
    expect(answerText({ unit: 'lb', perUnit: 3.4, ref: southBeef, range: null }).sentence).toBe(
      'Your $3.40/lb is the same as the South average ($3.40/lb) for October 2026.',
    );
  });

  it('Fallback answer for eggs in the South-less case', () => {
    const ref: Reference = { area: 'US', month: OCT_2026, price: 2.32, note: { kind: 'not-published', region: 'W' }, stale: false };
    const a = answerText({ unit: 'dozen', perUnit: 3.66, ref, range: { low: 2.1, high: 6.23 } });
    expect(a.sentence).toBe('Your $3.66/dozen is 58% above the U.S. average ($2.32/dozen) for October 2026. Past year: $2.10 to $6.23.');
    expect(a.notes).toEqual(["The West isn't published for this food, so this uses the U.S. average."]);
  });

  it('Region behind note', () => {
    const ref: Reference = {
      area: 'US', month: OCT_2026, price: 1.86, note: { kind: 'region-behind', region: 'NE', regionMonth: monthIndex('2026-04') }, stale: false,
    };
    expect(answerText({ unit: 'lb', perUnit: 1.86, ref, range: null }).notes).toEqual([
      "The Northeast's newest price is from April 2026, so this uses the U.S. average.",
    ]);
  });

  it('Stale note says "September 2026"', () => {
    const ref: Reference = { area: 'W', month: monthIndex('2026-09'), price: 1.01, note: { kind: 'none' }, stale: true };
    expect(answerText({ unit: 'lb', perUnit: 1, ref, range: null }).notes).toEqual([
      'Newest government price is from September 2026; it may be out of date.',
    ]);
  });

  it('Midwest and per gallon wording', () => {
    const ref: Reference = { area: 'MW', month: OCT_2026, price: 4, note: { kind: 'none' }, stale: false };
    expect(answerText({ unit: 'gallon', perUnit: 4, ref, range: null }).sentence).toBe(
      'Your $4.00/gallon is the same as the Midwest average ($4.00/gallon) for October 2026.',
    );
  });

  it('never uses the banned words', () => {
    const a = answerText({ unit: 'lb', perUnit: 1, ref: southBeef, range: { low: 3, high: 4 } });
    const all = [a.headline, a.sentence, ...a.notes, a.finePrint].join(' ').toLowerCase();
    for (const banned of ['cheapest', 'best price', 'market price today']) expect(all).not.toContain(banned);
  });
});
