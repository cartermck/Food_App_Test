import { afterEach, describe, expect, it, vi } from 'vitest';
import { addRecent, loadRecent, loadRegion, saveRegion } from './memory';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('phone memory (region and recent foods only)', () => {
  it('has no region until one is saved', () => {
    expect(loadRegion()).toBeNull();
  });

  it('AC9: remembers the region', () => {
    saveRegion('S');
    expect(loadRegion()).toBe('S');
  });

  it('ignores a stored value that is not a region', () => {
    localStorage.setItem('spc.region', JSON.stringify('Mars'));
    expect(loadRegion()).toBeNull();
    localStorage.setItem('spc.region', '{not json');
    expect(loadRegion()).toBeNull();
  });

  it('keeps the 4 most recent foods, newest first, no repeats', () => {
    expect(loadRecent()).toEqual([]);
    addRecent('eggs');
    addRecent('milk');
    addRecent('eggs');
    addRecent('bread');
    addRecent('rice');
    expect(addRecent('coffee')).toEqual(['coffee', 'rice', 'bread', 'eggs']);
    expect(loadRecent()).toEqual(['coffee', 'rice', 'bread', 'eggs']);
  });

  it('drops unknown food ids from storage', () => {
    localStorage.setItem('spc.recent', JSON.stringify(['eggs', 'caviar', 42]));
    expect(loadRecent()).toEqual(['eggs']);
  });

  it('stores nothing but the region and recent foods', () => {
    saveRegion('W');
    addRecent('eggs');
    expect(Object.keys(localStorage).sort()).toEqual(['spc.recent', 'spc.region']);
  });

  it('section 7 item 3: blocked storage (private browsing) never throws, it just forgets', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => saveRegion('S')).not.toThrow();
    expect(loadRegion()).toBeNull();
    expect(addRecent('eggs')).toEqual(['eggs']);
    expect(loadRecent()).toEqual([]);
  });

  it('tells the caller whether the region was really saved', () => {
    expect(saveRegion('S')).toBe(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(saveRegion('W')).toBe(false);
  });
});
