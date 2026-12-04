import { cents } from './format';

export type Label = 'good' | 'about' | 'above';
export type Direction = 'below' | 'above' | 'equal';

/**
 * Compares a price per unit with the average, from the prices as shown on screen (spec section 5,
 * rounding): both are rounded to the cent, the percent is worked out from those two and rounded to a
 * whole number (halves away from zero), and the label follows that whole percent:
 * Good deal at 10% or more below, Above average at 10% or more above, otherwise About average.
 * `direction` is "equal" only when the two shown prices are the same.
 */
export function compare(perUnit: number, average: number): { percent: number; label: Label; direction: Direction } {
  const shown = cents(perUnit);
  const avg = cents(average);
  const raw = ((shown - avg) / avg) * 100;
  // Clear floating-point noise first (e.g. 9.4999999 that is really 9.5).
  const clean = Math.round(raw * 1e6) / 1e6;
  const percent = Math.sign(clean) * Math.round(Math.abs(clean)) || 0;
  const label: Label = percent <= -10 ? 'good' : percent >= 10 ? 'above' : 'about';
  const direction: Direction = shown === avg ? 'equal' : shown < avg ? 'below' : 'above';
  return { percent, label, direction };
}
