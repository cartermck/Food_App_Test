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
  it('holds eggs and ground beef only, with names from stack.md section 5', () => {
    expect(sample.foods.map(({ areas: _a, ...rest }) => rest)).toEqual([
      {
        id: 'eggs', name: 'Eggs, grade A large', blsName: 'Eggs, grade A, large, per doz.',
        item: '708111', unit: 'dozen',
      },
      {
        id: 'ground-beef', name: 'Ground beef, 100% beef',
        blsName: 'Ground beef, 100% beef, per lb.', item: '703112', unit: 'lb',
      },
    ]);
  });

  it('lists eggs for U.S. and South only, ground beef for all 5 areas', () => {
    const areasOf = (id: string) => Object.keys(sample.foods.find((f) => f.id === id)!.areas);
    expect(areasOf('eggs')).toEqual(['US', 'S']);
    expect(areasOf('ground-beef')).toEqual(['US', 'NE', 'MW', 'S', 'W']);
  });

  it('ends every price list at its latest month, starting from January 2000', () => {
    for (const food of sample.foods) {
      for (const [area, series] of Object.entries(food.areas)) {
        expect(series.latest, `${food.id} ${area}`).toBe('2026-10');
        expect(series.prices, `${food.id} ${area}`).toHaveLength(monthIndex(series.latest) + 1);
      }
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
