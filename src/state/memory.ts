import { AREA_IDS, FOOD_IDS, type AreaId, type FoodId } from '../data/types';

/**
 * What the site remembers on the phone: the region and recent food ids. Nothing else, and never a
 * typed price (spec section 4, AC11). If storage is blocked (private browsing), it quietly forgets.
 */
const REGION_KEY = 'spc.region';
const RECENT_KEY = 'spc.recent';
const MAX_RECENT = 4;

function read(key: string): unknown {
  try {
    const v = localStorage.getItem(key);
    return v == null ? null : JSON.parse(v);
  } catch {
    return null;
  }
}

/** Returns false if storage is blocked or full: the site still works, it just won't remember. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadRegion(): AreaId | null {
  const v = read(REGION_KEY);
  return (AREA_IDS as readonly unknown[]).includes(v) ? (v as AreaId) : null;
}

/** Saves the region. Returns false if it couldn't be saved on this phone. */
export function saveRegion(region: AreaId): boolean {
  return write(REGION_KEY, region);
}

export function loadRecent(): FoodId[] {
  const v = read(RECENT_KEY);
  return Array.isArray(v) ? (v.filter((x) => (FOOD_IDS as readonly unknown[]).includes(x)) as FoodId[]).slice(0, MAX_RECENT) : [];
}

/** Puts a food first in the recent list and saves it. Returns the new list. */
export function addRecent(id: FoodId): FoodId[] {
  const next = [id, ...loadRecent().filter((r) => r !== id)].slice(0, MAX_RECENT);
  write(RECENT_KEY, next);
  return next;
}
