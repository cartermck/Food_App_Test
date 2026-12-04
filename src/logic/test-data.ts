// Shared test helpers for the price math. Test-only: not used by the site.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AreaPrices, Food, PricesFile } from '../data/types';

export const sample = JSON.parse(
  readFileSync(resolve(__dirname, '../../public/data/prices.sample.json'), 'utf8'),
) as PricesFile;

export function food(id: string): Food {
  const f = sample.foods.find((x) => x.id === id);
  if (!f) throw new Error(`no ${id} in sample`);
  return f;
}

/** A price list from Jan 2000 that ends at `latest` (YYYY-MM), all at `price`, with `nulls` months blank. */
export function flat(latest: string, price: number, nulls: string[] = []): AreaPrices {
  const idx = (ym: string) => {
    const [y, m] = ym.split('-').map(Number) as [number, number];
    return (y - 2000) * 12 + (m - 1);
  };
  const prices: (number | null)[] = Array.from({ length: idx(latest) + 1 }, () => price);
  for (const n of nulls) prices[idx(n)] = null;
  return { latest, prices };
}

/** A made-up lb food for tests, with the given areas. */
export function testFood(areas: Food['areas']): Food {
  return { id: 'bread', name: 'Bread, white', blsName: 'Bread, white, pan, per lb.', item: '702111', unit: 'lb', areas };
}
