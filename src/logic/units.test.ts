import { describe, expect, it } from 'vitest';
import { parseNumber, toPerUnit, unitsFor } from './units';

describe('parseNumber (odd typing, build plan section 7 item 1)', () => {
  it.each([
    ['5.49', 5.49],
    ['$5.49', 5.49],
    ['5.49 ', 5.49],
    [' $ 5.49', 5.49],
    ['.99', 0.99],
    ['18', 18],
    ['5.', 5],
  ])('reads %j as %d', (text, n) => {
    expect(parseNumber(text)).toBe(n);
  });

  it.each(['', '   ', '0', '0.00', '-1', '-5.49', 'abc', 'x', 'two', '5,49', '1/2', '1e3', '5.4.9', '$'])(
    'rejects %j',
    (text) => {
      expect(parseNumber(text)).toBeNull();
    },
  );
});

describe('unitsFor', () => {
  it('offers weight units for lb foods', () => {
    expect(unitsFor('lb')).toEqual(['lb', 'oz', 'kg', 'g']);
  });
  it('offers egg count and dozen for eggs', () => {
    expect(unitsFor('dozen')).toEqual(['eggs', 'dozen']);
  });
  it('offers liquid units for milk', () => {
    expect(unitsFor('gallon')).toEqual(['gallon', 'half gallon', 'quart', 'fl oz']);
  });
});

describe('toPerUnit', () => {
  it('AC2: $5.49 for 18 eggs = $3.66 per dozen', () => {
    const r = toPerUnit('5.49', '18', 'eggs', 'dozen');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.perUnit).toBeCloseTo(3.66, 5);
    expect(r.math).toBe('$5.49 for 18 eggs = $3.66 per dozen');
  });

  it('works out pounds from ounces, grams and kilograms', () => {
    const oz = toPerUnit('3', '16', 'oz', 'lb');
    const g = toPerUnit('3', '453.592', 'g', 'lb');
    const kg = toPerUnit('3', '1', 'kg', 'lb');
    expect(oz.ok && oz.perUnit).toBeCloseTo(3, 6);
    expect(g.ok && g.perUnit).toBeCloseTo(3, 6);
    expect(kg.ok && kg.perUnit).toBeCloseTo(3 / 2.20462, 4);
  });

  it('shows the math for pounds', () => {
    const r = toPerUnit('$8.97', '3', 'lb', 'lb');
    expect(r.ok && r.math).toBe('$8.97 for 3 lb = $2.99 per lb');
  });

  it('works out gallons from fl oz, quarts and half gallons', () => {
    const floz = toPerUnit('1', '128', 'fl oz', 'gallon');
    const qt = toPerUnit('1', '2', 'quart', 'gallon');
    const half = toPerUnit('2.50', '1', 'half gallon', 'gallon');
    expect(floz.ok && floz.perUnit).toBeCloseTo(1, 6);
    expect(qt.ok && qt.perUnit).toBeCloseTo(2, 6);
    expect(half.ok && half.perUnit).toBeCloseTo(5, 6);
    expect(half.ok && half.math).toBe('$2.50 for 1 half gallon = $5.00 per gallon');
  });

  it('uses singular and plural unit words', () => {
    expect((toPerUnit('0.40', '1', 'eggs', 'dozen') as { math: string }).math).toBe('$0.40 for 1 egg = $4.80 per dozen');
    expect((toPerUnit('7', '2', 'dozen', 'dozen') as { math: string }).math).toBe('$7.00 for 2 dozen = $3.50 per dozen');
    expect((toPerUnit('3', '2', 'quart', 'gallon') as { math: string }).math).toBe('$3.00 for 2 quarts = $6.00 per gallon');
    expect((toPerUnit('3', '1.5', 'gallon', 'gallon') as { math: string }).math).toBe('$3.00 for 1.5 gallons = $2.00 per gallon');
    expect((toPerUnit('3', '2', 'half gallon', 'gallon') as { math: string }).math).toBe('$3.00 for 2 half gallons = $3.00 per gallon');
  });

  it('AC5: blank, 0, negative and letters are invalid', () => {
    for (const [p, a] of [['', '18'], ['5.49', ''], ['0', '18'], ['5.49', '0'], ['-5', '18'], ['abc', '18'], ['5.49', 'x']]) {
      expect(toPerUnit(p!, a!, 'eggs', 'dozen')).toEqual({ ok: false });
    }
  });

  it('rejects a unit that does not fit the food', () => {
    expect(toPerUnit('5', '1', 'oz', 'dozen')).toEqual({ ok: false });
  });

  it('section 7 item 4: very large or tiny amounts give an answer or invalid, never NaN or Infinity', () => {
    const tiny = toPerUnit('5', '0.01', 'lb', 'lb');
    expect(tiny.ok && tiny.perUnit).toBe(500);
    const huge = toPerUnit('5', '500', 'lb', 'lb');
    expect(huge.ok && huge.perUnit).toBe(0.01);
    // Rounds to $0.00 per lb: not a meaningful answer.
    expect(toPerUnit('0.01', '500', 'lb', 'lb')).toEqual({ ok: false });
    expect(toPerUnit('9'.repeat(400), '1', 'lb', 'lb')).toEqual({ ok: false });
    expect(toPerUnit('5', '0.' + '0'.repeat(400) + '1', 'lb', 'lb')).toEqual({ ok: false });
  });
});

describe('money rounding matches what compare uses', () => {
  it('shows $0.625 as $0.63 (halves up), not $0.62', async () => {
    const { money } = await import('./format');
    expect(money(0.625)).toBe('$0.63');
    expect(money(1.005)).toBe('$1.01');
    expect(money(3.66)).toBe('$3.66');
  });
});
