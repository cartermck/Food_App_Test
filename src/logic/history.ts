/** Index of the newest month with a price, or null if none. */
export function lastPublished(prices: (number | null)[]): number | null {
  for (let i = prices.length - 1; i >= 0; i--) if (prices[i] != null) return i;
  return null;
}

/** Low and high of the 12 months ending at `month` (inclusive), skipping missing months. */
export function yearRange(prices: (number | null)[], month: number): { low: number; high: number } | null {
  const vals = prices.slice(Math.max(0, month - 11), month + 1).filter((v): v is number => v != null);
  if (!vals.length) return null;
  return { low: Math.min(...vals), high: Math.max(...vals) };
}

export interface Change {
  dollars: number;
  percent: number;
}

function change(now: number, then: number | null | undefined): Change | null {
  if (then == null) return null;
  return { dollars: now - then, percent: ((now - then) / then) * 100 };
}

/**
 * Latest price, and the change since last month and since a year ago.
 * A change is null when the earlier month is missing (never shown as 0%).
 */
export function changes(prices: (number | null)[]): { month: number; price: number; sinceMonth: Change | null; sinceYear: Change | null } | null {
  const month = lastPublished(prices);
  if (month === null) return null;
  const price = prices[month] as number;
  return { month, price, sinceMonth: change(price, prices[month - 1]), sinceYear: change(price, prices[month - 12]) };
}
