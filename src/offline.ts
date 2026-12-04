/**
 * Registers the service worker (public/sw.js) so the site and the last price file stay on the phone,
 * and passes on its "new prices" signal. Only in the built site, not in development or tests.
 */

// The signal can arrive before the app is listening (the worker is fast on a good connection),
// so one that arrives with no listener is kept and handed to the next one.
let missed = false;
const listeners = new Set<() => void>();

export function notifyPricesUpdated(): void {
  if (!listeners.size) missed = true;
  listeners.forEach((cb) => cb());
}

/** Calls `cb` whenever newer prices arrive (and right away if some arrived earlier). Returns a stop function. */
export function onPricesUpdated(cb: () => void): () => void {
  listeners.add(cb);
  if (missed) {
    missed = false;
    cb();
  }
  return () => {
    listeners.delete(cb);
  };
}

export function registerOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
    if (e.data?.type === 'prices-updated') notifyPricesUpdated();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Files from this first visit were loaded before the worker was in charge: hand it the list.
        const urls = [location.origin + base, ...performance.getEntriesByType('resource').map((r) => r.name)].filter((u) =>
          u.startsWith(location.origin),
        );
        reg.active?.postMessage({ type: 'cache-urls', urls });
      })
      .catch(() => undefined);
  });
}
