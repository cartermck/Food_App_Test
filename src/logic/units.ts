import type { Unit } from '../data/types';
import { money } from './format';

export type InputUnit = 'lb' | 'oz' | 'kg' | 'g' | 'eggs' | 'dozen' | 'gallon' | 'half gallon' | 'quart' | 'fl oz';

/** How many of the food's unit one input unit is. */
const FACTORS: Record<Unit, Partial<Record<InputUnit, number>>> = {
  lb: { lb: 1, oz: 1 / 16, kg: 2.20462, g: 1 / 453.592 },
  dozen: { eggs: 1 / 12, dozen: 1 },
  gallon: { gallon: 1, 'half gallon': 0.5, quart: 0.25, 'fl oz': 1 / 128 },
};

/** The units offered in the Unit list for a food, in display order. */
export function unitsFor(unit: Unit): InputUnit[] {
  return Object.keys(FACTORS[unit]) as InputUnit[];
}

/**
 * Reads a typed price or amount. Accepts "5.49", "$5.49", " 5.49 ", ".99", "5.".
 * Returns null for blank, zero, negative, letters, commas, fractions or anything not finite.
 */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(/^\$\s*/, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Trims trailing zeros: 1.500 → "1.5", 18 → "18". */
function amountText(n: number): string {
  return String(+n.toFixed(3));
}

function unitWord(u: InputUnit, amount: number): string {
  if (u === 'eggs') return amount === 1 ? 'egg' : 'eggs';
  if (u === 'gallon' || u === 'half gallon' || u === 'quart') return amount === 1 ? u : u + 's';
  return u; // lb, oz, kg, g, fl oz, dozen don't change
}

export type PerUnitResult = { ok: true; perUnit: number; math: string } | { ok: false };

/**
 * Converts a shelf price for an amount into a price per the food's unit (lb, dozen or gallon),
 * with the "math line" shown under the answer, e.g. "$5.49 for 18 eggs = $3.66 per dozen".
 */
export function toPerUnit(priceText: string, amountText_: string, inputUnit: InputUnit, foodUnit: Unit): PerUnitResult {
  const price = parseNumber(priceText);
  const amount = parseNumber(amountText_);
  const factor = FACTORS[foodUnit][inputUnit];
  if (price === null || amount === null || factor === undefined) return { ok: false };
  const perUnit = price / (amount * factor);
  // Must be a real number that still shows as at least $0.01.
  if (!Number.isFinite(perUnit) || perUnit < 0.005) return { ok: false };
  const math = `${money(price)} for ${amountText(amount)} ${unitWord(inputUnit, amount)} = ${money(perUnit)} per ${foodUnit}`;
  return { ok: true, perUnit, math };
}
