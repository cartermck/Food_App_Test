import { describe, expect, it, vi } from 'vitest';
import { notifyPricesUpdated, onPricesUpdated } from './offline';

describe('new-prices signal from the service worker', () => {
  it('reaches a listener that is already listening', () => {
    const cb = vi.fn();
    const stop = onPricesUpdated(cb);
    notifyPricesUpdated();
    expect(cb).toHaveBeenCalledTimes(1);
    stop();
    notifyPricesUpdated();
    expect(cb).toHaveBeenCalledTimes(1);
    onPricesUpdated(() => {})(); // clear the one just missed
  });

  it('is not lost when it arrives before the app starts listening', () => {
    notifyPricesUpdated();
    const cb = vi.fn();
    const stop = onPricesUpdated(cb);
    expect(cb).toHaveBeenCalledTimes(1);
    stop();
    const later = vi.fn();
    onPricesUpdated(later)();
    expect(later).not.toHaveBeenCalled();
  });
});
