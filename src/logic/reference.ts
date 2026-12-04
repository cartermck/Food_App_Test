import type { AreaId, Food } from '../data/types';
import { lastPublished } from './history';
import { todayIndex } from './months';

export type RegionId = Exclude<AreaId, 'US'>;

export type Note =
  | { kind: 'none' }
  /** The region has no price for this food, so the U.S. average is used. */
  | { kind: 'not-published'; region: RegionId }
  /** The region's newest price is 3+ months older than the U.S. one, so the U.S. average is used. */
  | { kind: 'region-behind'; region: RegionId; regionMonth: number };

export interface Reference {
  /** Which area's average the answer uses. */
  area: AreaId;
  /** Month index (from January 2000) of the price used. */
  month: number;
  price: number;
  note: Note;
  /** The price used is from 3 or more months before the viewer's current month. */
  stale: boolean;
}

/** Months behind before we call data out of date, or prefer the U.S. over a lagging region. */
const LAG = 3;

/**
 * Picks the average to compare with (spec section 5, "Which month is used"):
 * the newest month with a price for the food in the chosen area; the U.S. average if the region
 * isn't published or is 3+ months behind the U.S. Returns null if the food has no price at all.
 */
export function pickReference(food: Food, chosen: AreaId, today: Date): Reference | null {
  const now = todayIndex(today);
  const make = (area: AreaId, month: number, note: Note): Reference => ({
    area,
    month,
    price: food.areas[area]!.prices[month] as number,
    note,
    stale: now - month >= LAG,
  });

  const us = food.areas.US ? lastPublished(food.areas.US.prices) : null;
  if (chosen === 'US') return us === null ? null : make('US', us, { kind: 'none' });

  const regional = food.areas[chosen] ? lastPublished(food.areas[chosen].prices) : null;
  if (regional === null) {
    return us === null ? null : make('US', us, { kind: 'not-published', region: chosen });
  }
  if (us !== null && us - regional >= LAG) {
    return make('US', us, { kind: 'region-behind', region: chosen, regionMonth: regional });
  }
  return make(chosen, regional, { kind: 'none' });
}
