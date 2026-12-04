import { describe, expect, it } from 'vitest';
import { monthIndex } from './months';
import { pickReference } from './reference';
import { flat, food, testFood } from './test-data';

const DEC_4_2026 = new Date(2026, 11, 4);

describe('pickReference', () => {
  it('AC3: eggs in the West use the U.S. average with the "isn\'t published" note', () => {
    const r = pickReference(food('eggs'), 'W', DEC_4_2026)!;
    expect(r.area).toBe('US');
    expect(r.price).toBe(2.32);
    expect(r.month).toBe(monthIndex('2026-10'));
    expect(r.note).toEqual({ kind: 'not-published', region: 'W' });
    expect(r.stale).toBe(false);
  });

  it('AC3: eggs in the South use the South', () => {
    const r = pickReference(food('eggs'), 'S', DEC_4_2026)!;
    expect(r.area).toBe('S');
    expect(r.price).toBe(2.37);
    expect(r.note).toEqual({ kind: 'none' });
  });

  it('U.S. chosen as the area uses the U.S. with no note', () => {
    const r = pickReference(food('eggs'), 'US', DEC_4_2026)!;
    expect(r.area).toBe('US');
    expect(r.note).toEqual({ kind: 'none' });
  });

  it('bread Northeast ending April 2026 while U.S. has October 2026 uses U.S. with the "region is behind" note', () => {
    const bread = testFood({ US: flat('2026-10', 1.86), NE: flat('2026-04', 1.97) });
    const r = pickReference(bread, 'NE', DEC_4_2026)!;
    expect(r.area).toBe('US');
    expect(r.price).toBe(1.86);
    expect(r.note).toEqual({ kind: 'region-behind', region: 'NE', regionMonth: monthIndex('2026-04') });
  });

  it('a region 2 months behind the U.S. still uses the region', () => {
    const bread = testFood({ US: flat('2026-10', 1.86), MW: flat('2026-08', 1.71) });
    const r = pickReference(bread, 'MW', DEC_4_2026)!;
    expect(r.area).toBe('MW');
    expect(r.month).toBe(monthIndex('2026-08'));
    expect(r.price).toBe(1.71);
  });

  it('a region that ends in blank months counts from its newest real price', () => {
    const bread = testFood({ US: flat('2026-10', 1.86), MW: flat('2026-10', 1.71, ['2026-08', '2026-09', '2026-10']) });
    const r = pickReference(bread, 'MW', DEC_4_2026)!;
    expect(r.area).toBe('US');
    expect(r.note).toEqual({ kind: 'region-behind', region: 'MW', regionMonth: monthIndex('2026-07') });
  });

  it('a region listed with no prices at all counts as not published', () => {
    const bread = testFood({ US: flat('2026-10', 1.86), W: { latest: '2000-02', prices: [null, null] } });
    expect(pickReference(bread, 'W', DEC_4_2026)!.note).toEqual({ kind: 'not-published', region: 'W' });
  });

  it('viewing on Dec 4, 2026 with newest month September 2026 is stale', () => {
    const potatoes = testFood({ US: flat('2026-09', 0.99) });
    const r = pickReference(potatoes, 'US', DEC_4_2026)!;
    expect(r.month).toBe(monthIndex('2026-09'));
    expect(r.stale).toBe(true);
  });

  it('newest month October 2026 viewed in December is not stale', () => {
    expect(pickReference(food('eggs'), 'US', DEC_4_2026)!.stale).toBe(false);
  });

  it('is null when the food has no price at all', () => {
    expect(pickReference(testFood({}), 'S', DEC_4_2026)).toBeNull();
  });
});
