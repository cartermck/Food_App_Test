/**
 * The data file contract between the data robot (Backend) and the site (Frontend).
 * Source of truth: food-price-tracker/design/build-plan.md, section 3.
 * Don't change this without telling the Engineering Lead.
 *
 * Real file: public/data/prices.json. Sample: public/data/prices.sample.json.
 */

/** Area ids: U.S. average plus the four BLS regions. */
export const AREA_IDS = ['US', 'NE', 'MW', 'S', 'W'] as const;
export type AreaId = (typeof AREA_IDS)[number];

/** The 15 MVP foods. */
export const FOOD_IDS = [
  'ground-beef',
  'chicken-whole',
  'chicken-breast',
  'bacon',
  'pork-chops',
  'chuck-roast',
  'bananas',
  'potatoes',
  'lemons',
  'bread',
  'eggs',
  'milk',
  'rice',
  'coffee',
  'cheddar',
] as const;
export type FoodId = (typeof FOOD_IDS)[number];

export type Unit = 'lb' | 'dozen' | 'gallon';

/** A month written as "YYYY-MM", for example "2026-10". */
export type YearMonth = string;

export interface Area {
  id: AreaId;
  /** For example "U.S. average", "South". */
  name: string;
  /** BLS area code: "0000" U.S., "0100" Northeast, "0200" Midwest, "0300" South, "0400" West. */
  blsCode: string;
}

export interface AreaPrices {
  /** Last month in `prices`. */
  latest: YearMonth;
  /**
   * Monthly average price in dollars per `unit`.
   * prices[0] is the file's `start` month (January 2000), prices[i] is i months later,
   * and the list ends at `latest`. A missing month is `null`, never 0.
   */
  prices: (number | null)[];
}

export interface Food {
  id: FoodId;
  /** App name from stack.md section 5, word for word. */
  name: string;
  /** Exact BLS item name from stack.md section 5. */
  blsName: string;
  /** BLS item code, for example "708111". */
  item: string;
  unit: Unit;
  /** Only the areas BLS publishes for this food are listed. */
  areas: Partial<Record<AreaId, AreaPrices>>;
}

export interface PricesFile {
  schema: 1;
  /** When the data robot last changed the file (ISO time). */
  updated: string;
  /** Every price list starts at this month: "2000-01". */
  start: YearMonth;
  areas: Area[];
  /** Two-letter state code (50 states + DC) to area id, using BLS region definitions. */
  states: Record<string, Exclude<AreaId, 'US'>>;
  foods: Food[];
}
