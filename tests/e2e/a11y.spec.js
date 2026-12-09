// End-to-end and accessibility checks in a real browser, with axe-core (WCAG 2.2 AA rules).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** @param {import('@playwright/test').Page} page */
async function noViolations(page) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
    .map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

test('home page has no WCAG violations', async ({ page }) => {
  await page.goto('/');
  await noViolations(page);
});

test('sample plan: agents run, verdict shows, plan has no violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try a sample' }).click();
  await expect(page.getByRole('heading', { name: 'Your plan is pakka.' })).toBeVisible();
  await expect(page.locator('#result')).toBeFocused();
  for (const name of ['Schedule', 'Budget', 'Checklist', 'Audit']) {
    await page.getByRole('tab', { name: new RegExp(name) }).click();
    await noViolations(page);
  }
});

test('editing the budget re-checks instantly and Rebalance fixes it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try a sample' }).click();
  await page.getByRole('tab', { name: /Budget/ }).click();
  await page.getByLabel('Venue amount in rupees').fill('1');
  await expect(page.getByRole('heading', { name: /failing after your edits/ })).toBeVisible();
  await page.getByRole('button', { name: 'Rebalance with code' }).click();
  await expect(page.getByRole('heading', { name: 'Your edits still hold. Pakka.' })).toBeVisible();
});

test('impossible brief offers fixes and one tap re-plans', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try an impossible brief' }).click();
  await expect(page.getByRole('heading', { name: /can’t work as entered/ })).toBeVisible();
  await noViolations(page);
  await page.getByRole('button', { name: /Invite 50 guests/ }).click();
  await expect(page.getByRole('heading', { name: 'Your plan is pakka.' })).toBeVisible();
});

test('keyboard: tabs move with arrow keys', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try a sample' }).click();
  await page.getByRole('tab', { name: /Schedule/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Budget/ })).toBeFocused();
  await expect(page.getByRole('tab', { name: /Budget/ })).toHaveAttribute('aria-selected', 'true');
});

test('bad input is explained and focused', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Number of guests').fill('0');
  await page.getByRole('button', { name: /Make it pakka/ }).click();
  await expect(page.getByRole('alert')).toHaveText(/Guests must be/);
  await expect(page.getByLabel('Number of guests')).toBeFocused();
});

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });
  test('plan screens have no WCAG violations in dark mode', async ({ page }) => {
    await page.goto('/');
    await noViolations(page);
    await page.getByRole('button', { name: 'Try a sample' }).click();
    await expect(page.getByRole('heading', { name: 'Your plan is pakka.' })).toBeVisible();
    for (const name of ['Budget', 'Checklist']) {
      await page.getByRole('tab', { name: new RegExp(name) }).click();
      await noViolations(page);
    }
  });
});
