import type { AreaId, Unit } from '../data/types';
import { compare, type Label } from './compare';
import { cents, money } from './format';
import { monthName } from './months';
import type { Reference } from './reference';

/** Shown in small print under every answer (spec section 5). */
export const FINE_PRINT = 'Government averages mix all stores and brands. Organic or premium items will usually look expensive.';

export const REGION_NAMES: Record<AreaId, string> = { US: 'U.S.', NE: 'Northeast', MW: 'Midwest', S: 'South', W: 'West' };
const HEADLINES: Record<Label, string> = { good: 'Good deal.', about: 'About average.', above: 'Above average.' };

export interface Answer {
  label: Label;
  percent: number;
  /** "Good deal." */
  headline: string;
  /** "Your $2.99/lb is 12% below the South average ($3.40/lb) for October 2026. Past year: $3.10 to $3.62." */
  sentence: string;
  /** Parts of `sentence` shown in bold, in order: the comparison ("12% below", "matches"), "U.S. average" when used, and the month. */
  emphasis: string[];
  /** Fallback, region-behind and out-of-date notes, in that order. */
  notes: string[];
  finePrint: string;
}

/** Builds the answer's sentences, word for word from spec section 5. */
export function answerText(input: { unit: Unit; perUnit: number; ref: Reference; range: { low: number; high: number } | null }): Answer {
  const { unit, perUnit, ref, range } = input;
  const { percent, label, direction } = compare(perUnit, ref.price);
  // Spec section 5: never "0%" or "the same as".
  const diff =
    direction === 'equal' ? 'matches' : percent === 0 ? `less than 1% ${direction}` : `${Math.abs(percent)}% ${direction}`;
  const verb = direction === 'equal' ? diff : `is ${diff}`;
  let sentence = `Your ${money(perUnit)}/${unit} ${verb} the ${REGION_NAMES[ref.area]} average (${money(ref.price)}/${unit}) for ${monthName(ref.month)}.`;
  if (range) {
    sentence += ` Past year: ${money(range.low)} to ${money(range.high)}.`;
    if (cents(perUnit) < cents(range.low)) sentence += ' Lower than any month in the past year.';
  }

  const notes: string[] = [];
  if (ref.note.kind === 'not-published') {
    notes.push(`The ${REGION_NAMES[ref.note.region]} isn't published for this food, so this uses the U.S. average.`);
  } else if (ref.note.kind === 'region-behind') {
    notes.push(`The ${REGION_NAMES[ref.note.region]}'s newest price is from ${monthName(ref.note.regionMonth)}, so this uses the U.S. average.`);
  }
  if (ref.stale) notes.push(`Newest government price is from ${monthName(ref.month)}; it may be out of date.`);

  const emphasis = [diff, ...(ref.area === 'US' ? ['U.S. average'] : []), monthName(ref.month)];
  return { label, percent, headline: HEADLINES[label], sentence, emphasis, notes, finePrint: FINE_PRINT };
}
