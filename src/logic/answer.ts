import type { AreaId, Unit } from '../data/types';
import { compare, type Label } from './compare';
import { money } from './format';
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
  /** Fallback, region-behind and out-of-date notes, in that order. */
  notes: string[];
  finePrint: string;
}

/** Builds the answer's sentences, word for word from spec section 5. */
export function answerText(input: { unit: Unit; perUnit: number; ref: Reference; range: { low: number; high: number } | null }): Answer {
  const { unit, perUnit, ref, range } = input;
  const { percent, label } = compare(perUnit, ref.price);
  const diff = percent === 0 ? 'the same as' : `${Math.abs(percent)}% ${percent < 0 ? 'below' : 'above'}`;
  let sentence = `Your ${money(perUnit)}/${unit} is ${diff} the ${REGION_NAMES[ref.area]} average (${money(ref.price)}/${unit}) for ${monthName(ref.month)}.`;
  if (range) {
    sentence += ` Past year: ${money(range.low)} to ${money(range.high)}.`;
    if (perUnit < range.low) sentence += ' Lower than any month in the past year.';
  }

  const notes: string[] = [];
  if (ref.note.kind === 'not-published') {
    notes.push(`The ${REGION_NAMES[ref.note.region]} isn't published for this food, so this uses the U.S. average.`);
  } else if (ref.note.kind === 'region-behind') {
    notes.push(`The ${REGION_NAMES[ref.note.region]}'s newest price is from ${monthName(ref.note.regionMonth)}, so this uses the U.S. average.`);
  }
  if (ref.stale) notes.push(`Newest government price is from ${monthName(ref.month)}; it may be out of date.`);

  return { label, percent, headline: HEADLINES[label], sentence, notes, finePrint: FINE_PRINT };
}
