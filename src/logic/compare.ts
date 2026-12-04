export type Label = 'good' | 'about' | 'above';

/**
 * Compares a price per unit with the average. The percent is the whole number shown on screen
 * (negative = below), and the label follows that shown number (spec section 5, rounding):
 * Good deal at 10% or more below, Above average at 10% or more above, otherwise About average.
 */
export function compare(perUnit: number, average: number): { percent: number; label: Label } {
  const raw = ((perUnit - average) / average) * 100;
  // Clear floating-point noise first (e.g. 9.4999999 that is really 9.5), then round halves away from zero.
  const clean = Math.round(raw * 1e6) / 1e6;
  const percent = Math.sign(clean) * Math.round(Math.abs(clean)) || 0;
  const label: Label = percent <= -10 ? 'good' : percent >= 10 ? 'above' : 'about';
  return { percent, label };
}
