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

/** Made-up history from `from` (Jan 2000) to the real latest value, with a gentle wiggle. */
function series(from, latest, seed, spike) {
  const last = idx(LATEST);
  const prices = [];
  for (let i = 0; i <= last; i++) {
    const t = i / last;
    let p = from + (latest - from) * t ** 1.4;
    p *= 1 + 0.025 * Math.sin(i / 2.3 + seed) + 0.015 * Math.sin(i / 7.1 + seed * 2);
    if (spike) p *= 1 + spike.size * Math.exp(-(((i - idx(spike.at)) / spike.width) ** 2));
    prices.push(round3(p));
  }
  prices[idx(SHUTDOWN)] = null;
  prices[last] = latest; // real BLS value
  return { latest: LATEST, prices };
}

const states = {};
for (const s of ['CT', 'ME', 'MA', 'NH', 'RI', 'VT', 'NJ', 'NY', 'PA']) states[s] = 'NE';
for (const s of ['IL', 'IN', 'MI', 'OH', 'WI', 'IA', 'KS', 'MN', 'MO', 'NE', 'ND', 'SD']) states[s] = 'MW';
for (const s of ['DE', 'DC', 'FL', 'GA', 'MD', 'NC', 'SC', 'VA', 'WV', 'AL', 'KY', 'MS', 'TN', 'AR', 'LA', 'OK', 'TX']) states[s] = 'S';
for (const s of ['AZ', 'CO', 'ID', 'MT', 'NV', 'NM', 'UT', 'WY', 'AK', 'CA', 'HI', 'OR', 'WA']) states[s] = 'W';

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
    {
      id: 'eggs',
      name: 'Eggs, grade A large',
      blsName: 'Eggs, grade A, large, per doz.',
      item: '708111',
      unit: 'dozen',
      areas: {
        US: series(0.96, 2.32, 1, eggSpike),
        S: series(0.92, 2.37, 2, eggSpike),
      },
    },
    {
      id: 'ground-beef',
      name: 'Ground beef, 100% beef',
      blsName: 'Ground beef, 100% beef, per lb.',
      item: '703112',
      unit: 'lb',
      areas: {
        US: series(1.63, 6.76, 3),
        NE: series(1.85, 6.68, 4),
        MW: series(1.52, 6.69, 5),
        S: series(1.48, 6.32, 6),
        W: series(1.71, 7.29, 7),
      },
    },
  ],
};

writeFileSync(new URL('../public/data/prices.sample.json', import.meta.url), JSON.stringify(file) + '\n');
console.log('Wrote public/data/prices.sample.json');
