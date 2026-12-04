import { expect, test, type Page } from '@playwright/test';

// F7: after the first visit the site works with no signal, and a newer price file is picked up.

async function waitForOfflineCopy(page: Page) {
  // Wait until the service worker is in charge and has stored the page and the price file.
  await page.waitForFunction(async () => {
    if (!navigator.serviceWorker.controller) return false;
    const keys = await caches.keys();
    if (!keys.length) return false;
    const cache = await caches.open(keys[0]!);
    const urls = (await cache.keys()).map((r) => new URL(r.url).pathname);
    return urls.includes('/') && urls.some((u) => u.endsWith('/data/prices.sample.json')) && urls.some((u) => u.endsWith('.js'));
  }, undefined, { timeout: 15_000 });
}

test('with the network off after the first visit, the site still opens and answers', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Is this a good price?' })).toBeVisible();
  await page.reload(); // second load: the worker is in charge
  await waitForOfflineCopy(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Is this a good price?' })).toBeVisible();
  await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Eggs, grade A large' });
  await page.getByLabel('Shelf price').fill('5.49');
  await page.getByLabel('Amount').fill('18');
  await expect(page.getByTestId('answer')).toContainText('$5.49 for 18 eggs = $3.66 per dozen');
  await context.setOffline(false);
});

test('a newer price file shows up on the same visit, without clearing what was typed', async ({ page, context }) => {
  await page.goto('/');
  await page.reload();
  await waitForOfflineCopy(page);

  // From now on the server has a newer file: eggs U.S. October 2026 = $2.50.
  await context.route('**/data/prices.sample.json', async (route) => {
    const res = await route.fetch();
    const data = await res.json();
    const eggs = data.foods.find((f: { id: string }) => f.id === 'eggs');
    eggs.areas.US.prices[eggs.areas.US.prices.length - 1] = 2.5;
    await route.fulfill({ response: res, json: data });
  });

  await page.reload();
  await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Eggs, grade A large' });
  await page.getByLabel('Shelf price').fill('5.49');
  await page.getByLabel('Amount').fill('18');
  // The phone's copy answers first; the newer file replaces it in the background.
  await expect(page.getByTestId('answer')).toContainText('($2.50/dozen)', { timeout: 10_000 });
  await expect(page.getByLabel('Shelf price')).toHaveValue('5.49');
});
