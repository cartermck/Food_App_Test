import { FOOD_IDS, type PricesFile } from './types';

/** Light check that a loaded file has the build plan section 3 layout. */
export function isPricesFile(x: unknown): x is PricesFile {
  if (!x || typeof x !== 'object') return false;
  const f = x as Partial<PricesFile>;
  return (
    f.schema === 1 &&
    f.start === '2000-01' &&
    Array.isArray(f.areas) &&
    !!f.states &&
    typeof f.states === 'object' &&
    Array.isArray(f.foods) &&
    f.foods.length > 0 &&
    f.foods.every(
      (food) =>
        food &&
        (FOOD_IDS as readonly string[]).includes(food.id) &&
        typeof food.name === 'string' &&
        typeof food.blsName === 'string' &&
        ['lb', 'dozen', 'gallon'].includes(food.unit) &&
        food.areas &&
        typeof food.areas === 'object' &&
        Object.values(food.areas).every((a) => a && Array.isArray(a.prices)),
    )
  );
}

/** Fetches and checks the price file. Throws on network errors, bad status or wrong layout. */
export async function loadPrices(url: string): Promise<PricesFile> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data: unknown = await res.json();
  if (!isPricesFile(data)) throw new Error('Unexpected file layout');
  return data;
}
