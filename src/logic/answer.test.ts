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
    expect(a.emphasis).toEqual(['12% below', 'October 2026']);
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

  it('equal shown prices say "matches" (spec section 5)', () => {
    const west: Reference = { area: 'W', month: OCT_2026, price: 7.29, note: { kind: 'none' }, stale: false };
    const a = answerText({ unit: 'lb', perUnit: 7.29, ref: west, range: null });
    expect(a.headline).toBe('About average.');
    expect(a.sentence).toBe('Your $7.29/lb matches the West average ($7.29/lb) for October 2026.');
    expect(a.emphasis).toEqual(['matches', 'October 2026']);
  });

  it('different prices that round to 0% say "less than 1% below/above", never 0%', () => {
    const west: Reference = { area: 'W', month: OCT_2026, price: 7.29, note: { kind: 'none' }, stale: false };
    const below = answerText({ unit: 'lb', perUnit: 7.28, ref: west, range: null });
    const above = answerText({ unit: 'lb', perUnit: 7.3, ref: west, range: null });
    expect(below.sentence).toBe('Your $7.28/lb is less than 1% below the West average ($7.29/lb) for October 2026.');
    expect(above.sentence).toBe('Your $7.30/lb is less than 1% above the West average ($7.29/lb) for October 2026.');
    expect(below.emphasis[0]).toBe('less than 1% below');
    for (const a of [below, above]) expect(a.sentence).not.toContain('0%');
  });

  it('AC4: bananas $0.56 against the Midwest $0.621 show 10% below and Good deal', () => {
    const mw: Reference = { area: 'MW', month: OCT_2026, price: 0.621, note: { kind: 'none' }, stale: false };
    const a = answerText({ unit: 'lb', perUnit: 0.56, ref: mw, range: null });
    expect(a.headline).toBe('Good deal.');
    expect(a.sentence).toBe('Your $0.56/lb is 10% below the Midwest average ($0.62/lb) for October 2026.');
  });

  it('"Lower than any month" compares the prices as shown', () => {
    // $2.995 shows as $3.00, the same as the low: not lower.
    const a = answerText({ unit: 'lb', perUnit: 2.995, ref: southBeef, range: { low: 3.0, high: 3.62 } });
    expect(a.sentence).not.toContain('Lower than any month');
  });

  it('Fallback answer for eggs in the South-less case', () => {
    const ref: Reference = { area: 'US', month: OCT_2026, price: 2.32, note: { kind: 'not-published', region: 'W' }, stale: false };
    const a = answerText({ unit: 'dozen', perUnit: 3.66, ref, range: { low: 2.1, high: 6.23 } });
    expect(a.sentence).toBe('Your $3.66/dozen is 58% above the U.S. average ($2.32/dozen) for October 2026. Past year: $2.10 to $6.23.');
    expect(a.emphasis).toEqual(['58% above', 'U.S. average', 'October 2026']);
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
      'Your $4.00/gallon matches the Midwest average ($4.00/gallon) for October 2026.',
    );
  });

  it('never uses the banned words', () => {
    const a = answerText({ unit: 'lb', perUnit: 1, ref: southBeef, range: { low: 3, high: 4 } });
    const all = [a.headline, a.sentence, ...a.notes, a.finePrint].join(' ').toLowerCase();
    for (const banned of ['cheapest', 'best price', 'market price today', 'the same as']) expect(all).not.toContain(banned);
  });
});
