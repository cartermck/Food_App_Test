import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// F7: automated WCAG 2.1 AA scan (axe) of every screen in light and dark, with an answer showing.
// Automated scans catch only part of the problems; keyboard and focus checks are below,
// and a real screen reader pass is left to QA on carter's phone.

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-04T12:00:00'));
});

async function scan(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // The chart library's own small logo link sits inside its canvas area; a full-size text link sits below.
    .exclude('a[href*="utm_medium=lwc-link"]')
    .analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme, reducedMotion: 'reduce' });

    test('Check screen with each answer state has no WCAG 2.1 AA problems', async ({ page }) => {
      await page.goto('/#region');
      await page.getByRole('radio', { name: /West/ }).click();
      await page.goto('/');
      for (const [food, price, amount] of [
        ['Ground beef, 100% beef', '4.99', '1'],
        ['Bananas', '0.73', '1'],
        ['Eggs, grade A large', '5.49', '18'],
        ['Potatoes, white', '4.99', '5'],
        ['Eggs, grade A large', 'abc', '1'],
      ]) {
        await page.getByLabel('Food', { exact: true }).selectOption({ label: food! });
        await page.getByLabel('Shelf price').fill(price!);
        await page.getByLabel('Amount').fill(amount!);
        expect(await scan(page), `${food} ${price}`).toEqual([]);
      }
    });

    test('Chart screen has no WCAG 2.1 AA problems', async ({ page }) => {
      await page.goto('/#chart');
      await page.getByRole('button', { name: 'South', exact: true }).click();
      await page.locator('summary').click();
      expect(await scan(page)).toEqual([]);
    });

    test('Region screen has no WCAG 2.1 AA problems', async ({ page }) => {
      await page.goto('/#region');
      await page.getByLabel('Or pick your state').selectOption({ label: 'Georgia' });
      expect(await scan(page)).toEqual([]);
    });
  });
}

test('keyboard only: price can be checked and the region picked without a mouse', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Food', { exact: true }).focus();
  await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Eggs, grade A large' });
  await page.keyboard.press('Tab');
  await page.keyboard.type('5.49');
  await page.keyboard.press('Tab');
  await page.keyboard.type('18');
  await expect(page.getByTestId('answer')).toContainText('$3.66 per dozen');
  await page.getByRole('button', { name: /Region: .* · Change/ }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: /South/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: /South/ })).toHaveAttribute('aria-checked', 'true');
});

test('every focusable control shows a visible focus ring', async ({ page }) => {
  await page.goto('/');
  const missing = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button, select, input, a, [tabindex="0"]')) {
      if (!el.offsetParent) continue;
      el.focus({ focusVisible: true } as FocusOptions);
      if (document.activeElement !== el) continue;
      const s = getComputedStyle(el);
      if (s.outlineStyle === 'none' || parseFloat(s.outlineWidth) < 2) out.push(el.outerHTML.slice(0, 60));
    }
    return out;
  });
  expect(missing).toEqual([]);
});

test('still usable at 200% text zoom: no sideways scroll', async ({ page }) => {
  await page.goto('/');
  await page.addStyleTag({ content: 'html{font-size:200%} body{font-size:32px}' });
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(sw).toBeLessThanOrEqual(iw!);
});
