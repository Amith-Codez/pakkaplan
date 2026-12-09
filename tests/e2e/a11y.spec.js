// End-to-end and accessibility checks in a real browser, with axe-core (WCAG 2.2 AA rules).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PAKKA = 'Your wedding plan is pakka.';

/** @param {import('@playwright/test').Page} page */
async function noViolations(page) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
    .map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
}

/** @param {import('@playwright/test').Page} page */
async function sample(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try a sample' }).click();
  await expect(page.getByRole('heading', { name: PAKKA })).toBeVisible();
}

/** @param {import('@playwright/test').Page} page */
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('home page has no WCAG violations', async ({ page }) => {
  await page.goto('/');
  await noViolations(page);
});

test('sample: agents hand off live, verdict shows, whole plan has no violations', async ({ page }) => {
  await sample(page);
  await expect(page.locator('#result')).toBeFocused();
  await expect(page.locator('#feed')).toContainText('Assigned');
  await expect(page.locator('#feed')).toContainText('Verified · 12/12 checks');
  await expect(page.getByRole('navigation', { name: 'Plan sections' }).getByRole('link')).toHaveCount(6);
  await noViolations(page);
});

test('editing the budget re-checks instantly, auto-balance fixes it, undo restores', async ({ page }) => {
  await sample(page);
  await page.getByLabel('Venue amount in rupees').fill('1');
  await expect(page.getByRole('heading', { name: /failing after your edits/ })).toBeVisible();
  await expect(page.getByText(/not assigned yet/)).toBeVisible();
  await page.getByRole('button', { name: 'Auto-balance the budget' }).click();
  await expect(page.getByRole('heading', { name: 'Your edits still hold. Pakka.' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: /failing after your edits/ })).toBeVisible();
});

test('impossible brief offers fixes and one click re-plans', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try an impossible brief' }).click();
  await expect(page.getByRole('heading', { name: /can’t work as entered/ })).toBeVisible();
  await noViolations(page);
  await page.getByRole('button', { name: /Invite 50 guests/ }).click();
  await expect(page.getByRole('heading', { name: PAKKA })).toBeVisible();
});

test('stress test re-checks the plan with no AI call', async ({ page }) => {
  await sample(page);
  await page.getByRole('button', { name: '20% more guests' }).click();
  await expect(page.getByText(/^20% more guests: /)).toBeVisible();
  await expect(page.getByRole('button', { name: '20% more guests' })).toHaveAttribute('aria-pressed', 'true');
});

test('ticks survive a reload and the last plan can be reopened', async ({ page }) => {
  await sample(page);
  const first = page.locator('.next input[type="checkbox"]').first();
  const label = await first.getAttribute('aria-label');
  await first.check();
  await page.reload();
  await page.getByRole('button', { name: 'Open my last plan' }).click();
  await expect(page.getByRole('heading', { name: PAKKA })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: label ?? '' }).first()).toBeChecked();
});

test('keyboard: Ctrl+Enter plans, bad input is explained and focused', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Guests').fill('0');
  await page.getByLabel('Guests').press('Control+Enter');
  await expect(page.getByRole('alert')).toHaveText(/Guests must be/);
  await expect(page.getByLabel('Guests')).toBeFocused();
  await page.getByLabel('Guests').fill('120');
  await page.getByLabel('Guests').press('Control+Enter');
  await expect(page.getByRole('heading', { name: PAKKA })).toBeVisible();
});

test('theme toggle switches to dark, remembers it, and stays accessible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Use light theme' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Try a sample' }).click();
  await expect(page.getByRole('heading', { name: PAKKA })).toBeVisible();
  await noViolations(page);
});

test.describe('dark mode (system setting)', () => {
  test.use({ colorScheme: 'dark' });
  test('home and plan have no WCAG violations', async ({ page }) => {
    await page.goto('/');
    await noViolations(page);
    await page.getByRole('button', { name: 'Try a sample' }).click();
    await expect(page.getByRole('heading', { name: PAKKA })).toBeVisible();
    await noViolations(page);
  });
});

test.describe('phone width', () => {
  test.use({ viewport: { width: 360, height: 780 } });
  test('no sideways scrolling and no WCAG violations', async ({ page }) => {
    await page.goto('/');
    expect(await noSideScroll(page)).toBe(true);
    await noViolations(page);
    await page.getByRole('button', { name: 'Try a sample' }).click();
    await expect(page.getByRole('heading', { name: PAKKA })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    await noViolations(page);
  });
});

test.describe('400% zoom (320 px reflow) and high-contrast mode', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test('content reflows without sideways scrolling and stays accessible in forced colours', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await sample(page);
    expect(await noSideScroll(page)).toBe(true);
    await noViolations(page);
  });
});
