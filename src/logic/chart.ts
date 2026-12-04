import type { AreaId, Food } from '../data/types';
import { lastPublished, type Change } from './history';
import { monthOfIndex } from './months';

export const RANGES = ['1Y', '5Y', '10Y', 'All'] as const;
export type Range = (typeof RANGES)[number];
const MONTHS: Record<Range, number> = { '1Y': 12, '5Y': 60, '10Y': 120, All: Infinity };

/** First month with a price, or null. */
function firstPublished(prices: (number | null)[]): number | null {
  const i = prices.findIndex((p) => p != null);
  return i < 0 ? null : i;
}

/**
 * The months a chart range covers for the shown areas: it ends at the newest month any shown area
 * has, and never starts before the first published month (so chicken breast "All" starts in 2006).
 */
export function rangeWindow(food: Food, areas: AreaId[], range: Range): { start: number; end: number } | null {
  const lists = areas.map((a) => food.areas[a]?.prices).filter((p): p is (number | null)[] => !!p);
  const ends = lists.map(lastPublished).filter((i): i is number => i !== null);
  const firsts = lists.map(firstPublished).filter((i): i is number => i !== null);
  if (!ends.length) return null;
  const end = Math.max(...ends);
  const first = Math.min(...firsts);
  return { start: Math.max(first, end - MONTHS[range] + 1), end };
}

export type LinePoint = { time: string; value: number } | { time: string };

/** Chart points for months start..end. A missing month is a blank point, which draws a break. */
export function toLineData(prices: (number | null)[], start: number, end: number): LinePoint[] {
  const out: LinePoint[] = [];
  for (let i = start; i <= end; i++) {
    const time = `${monthOfIndex(i)}-01`;
    const v = prices[i];
    out.push(v == null ? { time } : { time, value: v });
  }
  return out;
}

/** "+$0.05 (+2.1%)", "−$0.50 (−20.0%)", "$0.00 (0.0%)". */
export function formatChange(c: Change): string {
  const d = Math.round(c.dollars * 100) / 100;
  const p = Math.round(c.percent * 10) / 10;
  const sign = d > 0 ? '+' : d < 0 ? '−' : '';
  return `${sign}$${Math.abs(d).toFixed(2)} (${sign}${Math.abs(p).toFixed(1)}%)`;
}

/**
 * Splits chart points into unbroken runs. The chart library draws straight through a blank point,
 * so each run is drawn as its own line, which leaves a real break where a month is missing (AC7).
 */
export function segments(points: LinePoint[]): { time: string; value: number }[][] {
  const out: { time: string; value: number }[][] = [];
  let run: { time: string; value: number }[] = [];
  for (const p of points) {
    if ('value' in p) run.push(p);
    else if (run.length) {
      out.push(run);
      run = [];
    }
  }
  if (run.length) out.push(run);
  return out;
}

/** Months in start..end with no price, not counting the years before the food was first published. */
export function missingMonths(prices: (number | null)[], start: number, end: number): number[] {
  const first = firstPublished(prices);
  if (first === null) return [];
  const last = lastPublished(prices) ?? -1;
  const out: number[] = [];
  for (let i = Math.max(start, first); i <= Math.min(end, last); i++) if (prices[i] == null) out.push(i);
  return out;
}
