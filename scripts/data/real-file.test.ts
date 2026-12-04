import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { runChecks } from './checks.ts';
import { monthIndex } from './build.ts';
import { FOODS } from './series.ts';
import type { PricesFile } from '../../src/data/types.ts';

// The real data file the robot publishes (first load: task B5).
const text = readFileSync(resolve(__dirname, '../../public/data/prices.json'), 'utf8');
const file = JSON.parse(text) as PricesFile;

describe('public/data/prices.json (real BLS data)', () => {
  it('passes the same 5 safety checks the robot runs', () => {
    const failed = runChecks(file).filter((r) => !r.ok);
    expect(failed).toEqual([]);
  });

  it('follows the data contract: schema 1 from January 2000, 5 areas, 15 foods in order', () => {
    expect(file.schema).toBe(1);
    expect(file.start).toBe('2000-01');
    expect(file.areas.map((a) => a.id)).toEqual(['US', 'NE', 'MW', 'S', 'W']);
    expect(file.foods.map((f) => f.id)).toEqual(FOODS.map((f) => f.id));
    expect(Object.keys(file.states)).toHaveLength(51);
  });

  it('has chicken breast empty before 2006 and no zeros anywhere', () => {
    const breast = file.foods.find((f) => f.id === 'chicken-breast')!.areas.US!;
    expect(breast.prices.slice(0, monthIndex('2006-01')).every((p) => p === null)).toBe(true);
    expect(text).not.toMatch(/[,[]0[,\]]/);
  });

  it('is under 100 KB compressed', () => {
    expect(gzipSync(text).length).toBeLessThan(100 * 1024);
  });
});
