/**
 * The 61 BLS average-price series the app uses, from stack.md section 5.
 * Series id = "APU" + area code + item code, for example APU0000708111 (eggs, U.S.).
 * Names are word for word from stack.md; don't edit them without telling Product/Spec.
 */
import type { Area, AreaId, FoodId, Unit } from '../../src/data/types.ts';

export const START = '2000-01';

export const AREAS: Area[] = [
  { id: 'US', name: 'U.S. average', blsCode: '0000' },
  { id: 'NE', name: 'Northeast', blsCode: '0100' },
  { id: 'MW', name: 'Midwest', blsCode: '0200' },
  { id: 'S', name: 'South', blsCode: '0300' },
  { id: 'W', name: 'West', blsCode: '0400' },
];

export interface FoodSpec {
  id: FoodId;
  name: string;
  blsName: string;
  item: string;
  unit: Unit;
  /** Areas BLS publishes this food for (the ones we keep). */
  areas: AreaId[];
}

const ALL: AreaId[] = ['US', 'NE', 'MW', 'S', 'W'];

export const FOODS: FoodSpec[] = [
  { id: 'ground-beef', name: 'Ground beef, 100% beef', blsName: 'Ground beef, 100% beef, per lb.', item: '703112', unit: 'lb', areas: ALL },
  { id: 'chicken-whole', name: 'Chicken, whole', blsName: 'Chicken, fresh, whole, per lb.', item: '706111', unit: 'lb', areas: ALL },
  { id: 'chicken-breast', name: 'Chicken breast, boneless', blsName: 'Chicken breast, boneless, per lb.', item: 'FF1101', unit: 'lb', areas: ALL },
  { id: 'bacon', name: 'Bacon', blsName: 'Bacon, sliced, per lb.', item: '704111', unit: 'lb', areas: ALL },
  { id: 'pork-chops', name: 'Pork chops, boneless', blsName: 'Chops, boneless, per lb.', item: '704212', unit: 'lb', areas: ALL },
  { id: 'chuck-roast', name: 'Chuck roast', blsName: 'Chuck roast, USDA Choice, boneless, per lb.', item: '703213', unit: 'lb', areas: ALL },
  { id: 'bananas', name: 'Bananas', blsName: 'Bananas, per lb.', item: '711211', unit: 'lb', areas: ALL },
  { id: 'potatoes', name: 'Potatoes, white', blsName: 'Potatoes, white, per lb.', item: '712112', unit: 'lb', areas: ALL },
  { id: 'lemons', name: 'Lemons', blsName: 'Lemons, per lb.', item: '711412', unit: 'lb', areas: ALL },
  { id: 'bread', name: 'Bread, white', blsName: 'Bread, white, pan, per lb.', item: '702111', unit: 'lb', areas: ALL },
  { id: 'eggs', name: 'Eggs, grade A large', blsName: 'Eggs, grade A, large, per doz.', item: '708111', unit: 'dozen', areas: ['US', 'S'] },
  { id: 'milk', name: 'Milk, whole', blsName: 'Milk, fresh, whole, fortified, per gal.', item: '709112', unit: 'gallon', areas: ['US', 'S', 'W'] },
  { id: 'rice', name: 'Rice, white', blsName: 'Rice, white, long grain, uncooked, per lb.', item: '701312', unit: 'lb', areas: ['US', 'S'] },
  { id: 'coffee', name: 'Coffee, ground', blsName: 'Coffee, 100%, ground roast, all sizes, per lb.', item: '717311', unit: 'lb', areas: ['US'] },
  { id: 'cheddar', name: 'Cheddar cheese', blsName: 'Cheddar cheese, natural, per lb.', item: '710212', unit: 'lb', areas: ['US', 'S', 'W'] },
];

/** BLS series id for a food in an area. */
export function seriesId(item: string, areaId: AreaId): string {
  const area = AREAS.find((a) => a.id === areaId);
  if (!area) throw new Error(`Unknown area ${areaId}`);
  return `APU${area.blsCode}${item}`;
}

/** All 61 series ids, in food then area order. */
export const SERIES_IDS: string[] = FOODS.flatMap((f) => f.areas.map((a) => seriesId(f.item, a)));

/** State (50 + DC) to BLS region, using BLS's Census region definitions. */
export const STATES: Record<string, Exclude<AreaId, 'US'>> = {};
for (const s of ['CT', 'ME', 'MA', 'NH', 'RI', 'VT', 'NJ', 'NY', 'PA']) STATES[s] = 'NE';
for (const s of ['IL', 'IN', 'MI', 'OH', 'WI', 'IA', 'KS', 'MN', 'MO', 'NE', 'ND', 'SD']) STATES[s] = 'MW';
for (const s of ['DE', 'DC', 'FL', 'GA', 'MD', 'NC', 'SC', 'VA', 'WV', 'AL', 'KY', 'MS', 'TN', 'AR', 'LA', 'OK', 'TX']) STATES[s] = 'S';
for (const s of ['AZ', 'CO', 'ID', 'MT', 'NV', 'NM', 'UT', 'WY', 'AK', 'CA', 'HI', 'OR', 'WA']) STATES[s] = 'W';
