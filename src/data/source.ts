/**
 * Which price file the site loads: the real BLS data from the data robot (B5).
 * Screen tests build the site with VITE_DATA_FILE=data/prices.sample.json so their
 * expected numbers stay fixed; the site then shows "Sample data" in its header.
 */
export const DATA_FILE: string = import.meta.env.VITE_DATA_FILE ?? 'data/prices.json';
export const IS_SAMPLE = DATA_FILE.includes('sample');
