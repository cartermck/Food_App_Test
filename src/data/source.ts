/**
 * Which price file the site loads. Until task B5 delivers real data, this is the sample file,
 * and the site says "Sample data" in its header. B5 switches it to 'data/prices.json'.
 */
export const DATA_FILE = 'data/prices.sample.json';
export const IS_SAMPLE = DATA_FILE.includes('sample');
