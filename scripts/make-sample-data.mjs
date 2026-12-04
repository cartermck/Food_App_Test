// Writes public/data/prices.sample.json: a small stand-in for the real data file
// so the site can be built before the data robot exists.
//
// REAL: the October 2026 values (BLS, from food-price-tracker/design/data-sources.md)
// and October 2025 = null (no BLS data: 2025 government shutdown).
// MADE UP: every other month is a smooth, repeatable curve that ends at the real value.
// Do not use this file for real answers. Run: node scripts/make-sample-data.mjs

import { writeFileSync } from 'node:fs';

const START_YEAR = 2000;
const LATEST = '2026-10';
const SHUTDOWN = '2025-10';

const idx = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return (y - START_YEAR) * 12 + (m - 1);
};
const round3 = (n) => Math.round(n * 1000) / 1000;

/**
 * Made-up history from `from` (Jan 2000) to the latest value, with a gentle wiggle.
 * opts.latest: last published month if not October 2026 (e.g. bread Northeast ends 2026-04).
 * opts.first: first published month (e.g. chicken breast starts 2006-01); earlier months are null.
 */
function series(from, latest, seed, spike, opts = {}) {
  const latestMonth = opts.latest ?? LATEST;
  const last = idx(latestMonth);
  const first = opts.first ? idx(opts.first) : 0;
  const prices = [];
  for (let i = 0; i <= last; i++) {
    const t = i / last;
    let p = from + (latest - from) * t ** 1.4;
    p *= 1 + 0.025 * Math.sin(i / 2.3 + seed) + 0.015 * Math.sin(i / 7.1 + seed * 2);
    if (spike) p *= 1 + spike.size * Math.exp(-(((i - idx(spike.at)) / spike.width) ** 2));
    prices.push(round3(p));
  }
  if (idx(SHUTDOWN) <= last) prices[idx(SHUTDOWN)] = null;
  for (let i = 0; i < first; i++) prices[i] = null;
  prices[last] = latest; // real BLS value where data-sources.md has one (see REAL below)
  return { latest: latestMonth, prices };
}

const states = {};
for (const s of ['CT', 'ME', 'MA', 'NH', 'RI', 'VT', 'NJ', 'NY', 'PA']) states[s] = 'NE';
for (const s of ['IL', 'IN', 'MI', 'OH', 'WI', 'IA', 'KS', 'MN', 'MO', 'NE', 'ND', 'SD']) states[s] = 'MW';
for (const s of ['DE', 'DC', 'FL', 'GA', 'MD', 'NC', 'SC', 'VA', 'WV', 'AL', 'KY', 'MS', 'TN', 'AR', 'LA', 'OK', 'TX']) states[s] = 'S';
for (const s of ['AZ', 'CO', 'ID', 'MT', 'NV', 'NM', 'UT', 'WY', 'AK', 'CA', 'HI', 'OR', 'WA']) states[s] = 'W';

const food = (id, name, blsName, item, unit, areas) => ({ id, name, blsName, item, unit, areas });
// Chicken breast is only published from 2006.
const br = { first: '2006-01' };

// REAL October 2026 values (data-sources.md): eggs U.S./South, milk, bread U.S./South/West, ground beef,
// chicken whole and breast, rice, bananas, potatoes (West is September 2026), coffee U.S.
// MADE UP (mockup values): bacon, pork chops, chuck roast, lemons, cheddar, and the last months of
// bread Northeast (April 2026) and Midwest (May 2026).

// Egg prices spiked in early 2025 (bird flu); the made-up curve shows a similar bump.
const eggSpike = { at: '2025-03', size: 1.2, width: 3 };

const file = {
  schema: 1,
  updated: '2026-11-10T00:00:00Z',
  start: '2000-01',
  areas: [
    { id: 'US', name: 'U.S. average', blsCode: '0000' },
    { id: 'NE', name: 'Northeast', blsCode: '0100' },
    { id: 'MW', name: 'Midwest', blsCode: '0200' },
    { id: 'S', name: 'South', blsCode: '0300' },
    { id: 'W', name: 'West', blsCode: '0400' },
  ],
  states,
  foods: [
    food('ground-beef', 'Ground beef, 100% beef', 'Ground beef, 100% beef, per lb.', '703112', 'lb', {
      US: series(1.63, 6.76, 3),
      NE: series(1.85, 6.68, 4),
      MW: series(1.52, 6.69, 5),
      S: series(1.48, 6.32, 6),
      W: series(1.71, 7.29, 7),
    }),
    food('chicken-whole', 'Chicken, whole', 'Chicken, fresh, whole, per lb.', '706111', 'lb', {
      US: series(1.05, 2.03, 8), NE: series(1.15, 2.18, 9), MW: series(1.0, 2.0, 10), S: series(0.98, 1.92, 11), W: series(1.12, 2.18, 12),
    }),
    food('chicken-breast', 'Chicken breast, boneless', 'Chicken breast, boneless, per lb.', 'FF1101', 'lb', {
      US: series(2.9, 4.1, 13, null, br), NE: series(3.0, 3.98, 14, null, br), MW: series(2.7, 3.77, 15, null, br),
      S: series(2.8, 4.04, 16, null, br), W: series(3.1, 4.51, 17, null, br),
    }),
    food('bacon', 'Bacon', 'Bacon, sliced, per lb.', '704111', 'lb', {
      US: series(2.9, 7.38, 18), NE: series(3.1, 7.82, 19), MW: series(2.8, 7.06, 20), S: series(2.7, 7.01, 21), W: series(3.2, 8.04, 22),
    }),
    food('pork-chops', 'Pork chops, boneless', 'Chops, boneless, per lb.', '704212', 'lb', {
      US: series(3.2, 4.96, 23), NE: series(3.5, 5.31, 24), MW: series(3.0, 4.62, 25), S: series(3.1, 4.71, 26), W: series(3.6, 5.58, 27),
    }),
    food('chuck-roast', 'Chuck roast', 'Chuck roast, USDA Choice, boneless, per lb.', '703213', 'lb', {
      US: series(2.6, 8.41, 28), NE: series(2.9, 8.96, 29), MW: series(2.4, 7.88, 30), S: series(2.5, 8.02, 31), W: series(2.9, 9.12, 32),
    }),
    food('bananas', 'Bananas', 'Bananas, per lb.', '711211', 'lb', {
      US: series(0.5, 0.66, 33), NE: series(0.52, 0.68, 34), MW: series(0.47, 0.621, 35), S: series(0.46, 0.61, 36), W: series(0.55, 0.73, 37),
    }),
    food('potatoes', 'Potatoes, white', 'Potatoes, white, per lb.', '712112', 'lb', {
      US: series(0.35, 0.99, 38), NE: series(0.38, 0.99, 39), MW: series(0.31, 0.86, 40), S: series(0.37, 1.06, 41),
      W: series(0.36, 1.01, 42, null, { latest: '2026-09' }),
    }),
    food('lemons', 'Lemons', 'Lemons, per lb.', '711412', 'lb', {
      US: series(1.1, 2.14, 43), NE: series(1.2, 2.31, 44), MW: series(1.05, 2.02, 45), S: series(1.0, 1.98, 46), W: series(1.15, 2.27, 47),
    }),
    food('bread', 'Bread, white', 'Bread, white, pan, per lb.', '702111', 'lb', {
      US: series(0.93, 1.86, 48), NE: series(1.05, 1.97, 49, null, { latest: '2026-04' }), MW: series(0.88, 1.71, 50, null, { latest: '2026-05' }),
      S: series(0.86, 1.74, 51), W: series(1.0, 2.14, 52),
    }),
    food('eggs', 'Eggs, grade A large', 'Eggs, grade A, large, per doz.', '708111', 'dozen', {
      US: series(0.96, 2.32, 1, eggSpike),
      S: series(0.92, 2.37, 2, eggSpike),
    }),
    food('milk', 'Milk, whole', 'Milk, fresh, whole, fortified, per gal.', '709112', 'gallon', {
      US: series(2.78, 4.1, 53), S: series(2.75, 3.93, 54), W: series(2.9, 4.55, 55),
    }),
    food('rice', 'Rice, white', 'Rice, white, long grain, uncooked, per lb.', '701312', 'lb', {
      US: series(0.5, 1.1, 56), S: series(0.48, 1.23, 57),
    }),
    food('coffee', 'Coffee, ground', 'Coffee, 100%, ground roast, all sizes, per lb.', '717311', 'lb', {
      US: series(3.4, 9.25, 58),
    }),
    food('cheddar', 'Cheddar cheese', 'Cheddar cheese, natural, per lb.', '710212', 'lb', {
      US: series(3.8, 6.12, 59), S: series(3.7, 5.94, 60), W: series(3.9, 6.48, 61),
    }),
  ],
};

writeFileSync(new URL('../public/data/prices.sample.json', import.meta.url), JSON.stringify(file) + '\n');
console.log('Wrote public/data/prices.sample.json');
