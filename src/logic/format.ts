/** Rounds to the cent, halves up, the same way every price on screen is shown. */
export function cents(n: number): number {
  return Math.round(Math.round(n * 1e6) / 1e4) / 100;
}

/** $3.66 */
export function money(n: number): string {
  return '$' + cents(n).toFixed(2);
}
