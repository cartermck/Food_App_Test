/** Months are counted as an index from January 2000 (the data file's `start`). */
const START_YEAR = 2000;
const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-10" → 321. */
export function monthIndex(ym: string): number {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  return (y - START_YEAR) * 12 + (m - 1);
}

/** 321 → "2026-10". */
export function monthOfIndex(i: number): string {
  const y = START_YEAR + Math.floor(i / 12);
  const m = (i % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

/** 321 → "October 2026". */
export function monthName(i: number): string {
  return `${NAMES[i % 12]} ${START_YEAR + Math.floor(i / 12)}`;
}

/** The viewer's current month as an index (their own clock and time zone). */
export function todayIndex(today: Date): number {
  return (today.getFullYear() - START_YEAR) * 12 + today.getMonth();
}
