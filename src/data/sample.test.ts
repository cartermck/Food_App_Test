import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AREA_IDS, FOOD_IDS, type PricesFile } from './types';

const sample = JSON.parse(
  readFileSync(resolve(__dirname, '../../public/data/prices.sample.json'), 'utf8'),
) as PricesFile;

/** Months between the file's start (2000-01) and a "YYYY-MM" month. */
function monthIndex(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return (y - 2000) * 12 + (m - 1);
}

function priceAt(foodId: string, areaId: string, month: string): number | null | undefined {
  const food = sample.foods.find((f) => f.id === foodId);
  return food?.areas[areaId as keyof typeof food.areas]?.prices[monthIndex(month)];
}

describe('data contract constants (build plan section 3)', () => {
  it('lists the 5 areas', () => {
    expect([...AREA_IDS]).toEqual(['US', 'NE', 'MW', 'S', 'W']);
  });

  it('lists the 15 MVP foods', () => {
    expect([...FOOD_IDS]).toEqual([
      'ground-beef', 'chicken-whole', 'chicken-breast', 'bacon', 'pork-chops',
      'chuck-roast', 'bananas', 'potatoes', 'lemons', 'bread', 'eggs', 'milk',
      'rice', 'coffee', 'cheddar',
    ]);
  });
});

describe('prices.sample.json header', () => {
  it('is schema 1 starting January 2000 with an ISO update time', () => {
    expect(sample.schema).toBe(1);
    expect(sample.start).toBe('2000-01');
    expect(Number.isNaN(Date.parse(sample.updated))).toBe(false);
  });

  it('has the 5 areas with their BLS codes', () => {
    expect(sample.areas).toEqual([
      { id: 'US', name: 'U.S. average', blsCode: '0000' },
      { id: 'NE', name: 'Northeast', blsCode: '0100' },
      { id: 'MW', name: 'Midwest', blsCode: '0200' },
      { id: 'S', name: 'South', blsCode: '0300' },
      { id: 'W', name: 'West', blsCode: '0400' },
    ]);
  });
});

describe('prices.sample.json states (BLS census regions)', () => {
  const regions: Record<string, string[]> = {
    NE: ['CT', 'ME', 'MA', 'NH', 'RI', 'VT', 'NJ', 'NY', 'PA'],
    MW: ['IL', 'IN', 'MI', 'OH', 'WI', 'IA', 'KS', 'MN', 'MO', 'NE', 'ND', 'SD'],
    S: ['DE', 'DC', 'FL', 'GA', 'MD', 'NC', 'SC', 'VA', 'WV', 'AL', 'KY', 'MS', 'TN',
      'AR', 'LA', 'OK', 'TX'],
    W: ['AZ', 'CO', 'ID', 'MT', 'NV', 'NM', 'UT', 'WY', 'AK', 'CA', 'HI', 'OR', 'WA'],
  };

  it('covers the 50 states plus DC, nothing else', () => {
    expect(Object.keys(sample.states).sort()).toEqual(Object.values(regions).flat().sort());
    expect(Object.keys(sample.states)).toHaveLength(51);
  });

  it.each(Object.entries(regions))('maps every %s state to that region', (area, codes) => {
    for (const code of codes) expect(sample.states[code], code).toBe(area);
  });

  it('maps Georgia to South (spec AC9 example)', () => {
    expect(sample.states.GA).toBe('S');
  });
});

describe('prices.sample.json foods', () => {
  it('holds the 15 MVP foods in order, with names from stack.md section 5', () => {
    expect(sample.foods.map(({ areas: _a, ...rest }) => rest)).toEqual([
      { id: 'ground-beef', name: 'Ground beef, 100% beef', blsName: 'Ground beef, 100% beef, per lb.', item: '703112', unit: 'lb' },
      { id: 'chicken-whole', name: 'Chicken, whole', blsName: 'Chicken, fresh, whole, per lb.', item: '706111', unit: 'lb' },
      { id: 'chicken-breast', name: 'Chicken breast, boneless', blsName: 'Chicken breast, boneless, per lb.', item: 'FF1101', unit: 'lb' },
      { id: 'bacon', name: 'Bacon', blsName: 'Bacon, sliced, per lb.', item: '704111', unit: 'lb' },
      { id: 'pork-chops', name: 'Pork chops, boneless', blsName: 'Chops, boneless, per lb.', item: '704212', unit: 'lb' },
      { id: 'chuck-roast', name: 'Chuck roast', blsName: 'Chuck roast, USDA Choice, boneless, per lb.', item: '703213', unit: 'lb' },
      { id: 'bananas', name: 'Bananas', blsName: 'Bananas, per lb.', item: '711211', unit: 'lb' },
      { id: 'potatoes', name: 'Potatoes, white', blsName: 'Potatoes, white, per lb.', item: '712112', unit: 'lb' },
      { id: 'lemons', name: 'Lemons', blsName: 'Lemons, per lb.', item: '711412', unit: 'lb' },
      { id: 'bread', name: 'Bread, white', blsName: 'Bread, white, pan, per lb.', item: '702111', unit: 'lb' },
      { id: 'eggs', name: 'Eggs, grade A large', blsName: 'Eggs, grade A, large, per doz.', item: '708111', unit: 'dozen' },
      { id: 'milk', name: 'Milk, whole', blsName: 'Milk, fresh, whole, fortified, per gal.', item: '709112', unit: 'gallon' },
      { id: 'rice', name: 'Rice, white', blsName: 'Rice, white, long grain, uncooked, per lb.', item: '701312', unit: 'lb' },
      { id: 'coffee', name: 'Coffee, ground', blsName: 'Coffee, 100%, ground roast, all sizes, per lb.', item: '717311', unit: 'lb' },
      { id: 'cheddar', name: 'Cheddar cheese', blsName: 'Cheddar cheese, natural, per lb.', item: '710212', unit: 'lb' },
    ]);
  });

  it('lists only the areas BLS publishes for each food (stack.md section 5)', () => {
    const areasOf = (id: string) => Object.keys(sample.foods.find((f) => f.id === id)!.areas);
    const all = ['US', 'NE', 'MW', 'S', 'W'];
    for (const id of ['ground-beef', 'chicken-whole', 'chicken-breast', 'bacon', 'pork-chops', 'chuck-roast', 'bananas', 'potatoes', 'lemons', 'bread']) {
      expect(areasOf(id), id).toEqual(all);
    }
    expect(areasOf('eggs')).toEqual(['US', 'S']);
    expect(areasOf('milk')).toEqual(['US', 'S', 'W']);
    expect(areasOf('rice')).toEqual(['US', 'S']);
    expect(areasOf('coffee')).toEqual(['US']);
    expect(areasOf('cheddar')).toEqual(['US', 'S', 'W']);
  });

  it('ends every price list at its latest month, starting from January 2000', () => {
    const early: Record<string, string> = { 'bread NE': '2026-04', 'bread MW': '2026-05', 'potatoes W': '2026-09' };
    for (const food of sample.foods) {
      for (const [area, series] of Object.entries(food.areas)) {
        expect(series.latest, `${food.id} ${area}`).toBe(early[`${food.id} ${area}`] ?? '2026-10');
        expect(series.prices, `${food.id} ${area}`).toHaveLength(monthIndex(series.latest) + 1);
        expect(series.prices.at(-1), `${food.id} ${area}`).not.toBeNull();
      }
    }
  });

  it('has no chicken breast price before 2006', () => {
    for (const series of Object.values(sample.foods.find((f) => f.id === 'chicken-breast')!.areas)) {
      expect(series.prices.slice(0, monthIndex('2006-01')).every((p) => p === null)).toBe(true);
      expect(series.prices[monthIndex('2006-01')]).not.toBeNull();
    }
  });

  it('uses the real October 2026 BLS values (data-sources.md)', () => {
    expect(priceAt('eggs', 'US', '2026-10')).toBe(2.32);
    expect(priceAt('eggs', 'S', '2026-10')).toBe(2.37);
    expect(priceAt('ground-beef', 'US', '2026-10')).toBe(6.76);
    expect(priceAt('ground-beef', 'NE', '2026-10')).toBe(6.68);
    expect(priceAt('ground-beef', 'MW', '2026-10')).toBe(6.69);
    expect(priceAt('ground-beef', 'S', '2026-10')).toBe(6.32);
    expect(priceAt('ground-beef', 'W', '2026-10')).toBe(7.29);
    expect(priceAt('bananas', 'MW', '2026-10')).toBe(0.621);
    expect(priceAt('potatoes', 'W', '2026-09')).toBe(1.01);
    expect(priceAt('coffee', 'US', '2026-10')).toBe(9.25);
    expect(priceAt('milk', 'W', '2026-10')).toBe(4.55);
  });

  it('marks October 2025 (government shutdown) as null everywhere', () => {
    for (const food of sample.foods) {
      for (const area of Object.keys(food.areas)) {
        expect(priceAt(food.id, area, '2025-10'), `${food.id} ${area}`).toBeNull();
      }
    }
  });

  it('never stores 0 or a negative price: missing months are null', () => {
    for (const food of sample.foods) {
      for (const series of Object.values(food.areas)) {
        for (const p of series.prices) {
          if (p !== null) expect(p).toBeGreaterThan(0);
        }
      }
    }
  });
});
