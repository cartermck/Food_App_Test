/**
 * Registers the service worker (public/sw.js) so the site and the last price file stay on the phone.
 * Only in the built site, not in development or tests.
 */
export function registerOffline(onPricesUpdated: () => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
    if (e.data?.type === 'prices-updated') onPricesUpdated();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Files from this first visit were loaded before the worker was in charge: hand it the list.
        const urls = [
          location.origin + base,
          ...performance.getEntriesByType('resource').map((r) => r.name),
        ].filter((u) => u.startsWith(location.origin));
        reg.active?.postMessage({ type: 'cache-urls', urls });
      })
      .catch(() => undefined);
  });
}
