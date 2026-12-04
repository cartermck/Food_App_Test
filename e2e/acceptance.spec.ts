import { expect, test, type Page } from '@playwright/test';

// Spec section 6 acceptance checks that a script can see, at 390 px, on the built site with sample data.
// "Today" is pinned to Dec 4, 2026 so the out-of-date rule always behaves the same.
const TODAY = new Date('2026-12-04T12:00:00');

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
});

async function openCheck(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Is this a good price?' })).toBeVisible();
}

async function setRegion(page: Page, region: 'Northeast' | 'Midwest' | 'South' | 'West') {
  await page.goto('/#region');
  await page.getByRole('radio', { name: new RegExp(region) }).click();
}

async function check(page: Page, food: string, price: string, amount: string) {
  await openCheck(page);
  await page.getByLabel('Food', { exact: true }).selectOption({ label: food });
  await page.getByLabel('Shelf price').fill(price);
  await page.getByLabel('Amount').fill(amount);
}

const answer = (page: Page) => page.getByTestId('answer');

test('AC2: $5.49 for 18 eggs = $3.66 per dozen', async ({ page }) => {
  await check(page, 'Eggs, grade A large', '5.49', '18');
  await expect(answer(page)).toContainText('$5.49 for 18 eggs = $3.66 per dozen');
});

test('AC3: West uses the U.S. average with the note; South uses the South', async ({ page }) => {
  await setRegion(page, 'West');
  await check(page, 'Eggs, grade A large', '5.49', '18');
  await expect(answer(page)).toContainText('the U.S. average ($2.32/dozen) for October 2026.');
  await expect(answer(page)).toContainText("The West isn't published for this food, so this uses the U.S. average.");

  await setRegion(page, 'South');
  await check(page, 'Eggs, grade A large', '5.49', '18');
  await expect(answer(page)).toContainText('the South average ($2.37/dozen) for October 2026.');
  await expect(answer(page)).not.toContainText("isn't published");
});

test.describe('AC4: thresholds (ground beef, South, $6.32)', () => {
  const cases = [
    ['5.69', 'Good deal.', '10% below'],
    ['5.75', 'About average.', '9% below'],
    ['6.95', 'Above average.', '10% above'],
    ['6.32', 'About average.', 'matches'],
  ] as const;
  for (const [price, label, pct] of cases) {
    test(`$${price} a lb: ${label} (${pct})`, async ({ page }) => {
      await setRegion(page, 'South');
      await check(page, 'Ground beef, 100% beef', price, '1');
      await expect(answer(page)).toContainText(label);
      await expect(answer(page)).toContainText(pct);
    });
  }

  test('bananas $0.56 against Midwest $0.62: 10% below, Good deal', async ({ page }) => {
    await setRegion(page, 'Midwest');
    await check(page, 'Bananas', '0.56', '1');
    await expect(answer(page)).toContainText('Good deal.');
    await expect(answer(page)).toContainText('10% below the Midwest average ($0.62/lb)');
  });
});

test.describe('AC5: bad input', () => {
  const cases = [
    ['', '18'],
    ['0', '18'],
    ['abc', '18'],
    ['5.49', 'x'],
  ];
  for (const [price, amount] of cases) {
    test(`price "${price}", amount "${amount}" shows "Enter a price and amount" and no answer`, async ({ page }) => {
      await check(page, 'Eggs, grade A large', price!, amount!);
      await expect(page.getByText('Enter a price and amount')).toBeVisible();
      await expect(answer(page)).toHaveCount(0);
    });
  }
});

test('AC7: the eggs 5Y chart has a break at October 2025', async ({ page }) => {
  await page.goto('/#chart');
  await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Eggs, grade A large' });
  await expect(page.getByRole('button', { name: '5Y' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('gaps')).toHaveText('Break in the line: October 2025 was not published.');
  await expect(page.locator('.fig-canvas')).toHaveAttribute('aria-label', /November 2021 to October 2026/);
});

test('AC8: each range button changes the dates shown', async ({ page }) => {
  await page.goto('/#chart');
  await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Eggs, grade A large' });
  const chart = page.locator('.fig-canvas');
  const cases = [
    ['1Y', 'November 2025'],
    ['5Y', 'November 2021'],
    ['10Y', 'November 2016'],
    ['All', 'January 2000'],
  ];
  for (const [range, from] of cases) {
    await page.getByRole('button', { name: range!, exact: true }).click();
    await expect(chart).toHaveAttribute('aria-label', new RegExp(`${from} to October 2026`));
  }
});

test('AC9: the region survives closing and reopening; Georgia sets the South', async ({ page, context }) => {
  await page.goto('/#region');
  await page.getByLabel('Or pick your state').selectOption({ label: 'Georgia' });
  await expect(page.getByText('Georgia is in the South region. Saved.')).toBeVisible();
  await page.close();
  const again = await context.newPage();
  await again.clock.setFixedTime(TODAY);
  await again.goto('/');
  await expect(again.getByRole('button', { name: 'Region: South · Change' })).toBeVisible();
});

test.describe('AC10: phone fit', () => {
  for (const view of ['check', 'chart', 'region']) {
    test(`${view} screen: no sideways scroll, every control at least 44 px tall`, async ({ page }) => {
      await page.goto(`/#${view}`);
      await page.locator('main section').waitFor();
      if (view === 'check') {
        await page.getByLabel('Shelf price').fill('5.49');
        await page.getByLabel('Amount').fill('18');
        await expect(answer(page)).toBeVisible();
      }
      const [scrollWidth, innerWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth!);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('button, select, input, a, summary')]
          .filter((el) => (el as HTMLElement).offsetParent !== null)
          // The chart library's own small logo link (licence credit); a full-size text link sits under it.
          .filter((el) => !(el instanceof HTMLAnchorElement && el.href.includes('utm_medium=lwc-link')))
          .filter((el) => el.getBoundingClientRect().height < 44)
          .map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(small).toEqual([]);
    });
  }
});

test('AC11: after a check, reopening shows no record of the typed price', async ({ page, context }) => {
  await check(page, 'Eggs, grade A large', '5.49', '18');
  await expect(answer(page)).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(stored).not.toContain('5.49');
  expect(Object.keys(JSON.parse(stored)).sort()).toEqual(['spc.recent']);
  await page.close();
  const again = await context.newPage();
  await again.goto('/');
  await expect(again.getByLabel('Shelf price')).toHaveValue('');
  await expect(again.getByLabel('Amount')).toHaveValue('');
});

test('Stale: potatoes in the West say the newest price is from September 2026', async ({ page }) => {
  await setRegion(page, 'West');
  await check(page, 'Potatoes, white', '4.99', '5');
  await expect(answer(page)).toContainText('Newest government price is from September 2026; it may be out of date.');
});

test('no script errors on any screen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  for (const view of ['check', 'chart', 'region']) {
    await page.goto(`/#${view}`);
    await page.locator('main section').waitFor();
  }
  expect(errors).toEqual([]);
});
