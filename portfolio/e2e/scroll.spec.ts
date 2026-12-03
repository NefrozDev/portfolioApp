import { expect, test } from '@playwright/test';
import { openScreen } from './support/screens';

// A computer window: a 1366 × 620 laptop, and 1920 × 1080 zoomed to 200%.
const windows = [
  { name: 'laptop', width: 1366, height: 620 },
  { name: '1920 × 1080 at 200%', width: 960, height: 540 }
];

test.use({ reducedMotion: 'reduce' });

test.describe('the experiences page scrolls as a whole on a computer', () => {
  for (const size of windows) {
    test.describe(size.name, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test.beforeEach(async ({ page }) => {
        await openScreen(page, { name: 'en experiences', url: '/en/experiences' });
      });

      test('with the keyboard, from anywhere on the page', async ({ page }) => {
        await page.locator('h1').click();
        await page.keyboard.press('End');

        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await expect(page.locator('app-experience-card').last()).toBeInViewport();
      });

      test('with the mouse wheel over the header', async ({ page }) => {
        const header = page.locator('app-site-header').first();
        const box = await header.boundingBox();
        expect(box).not.toBeNull();
        await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
        await page.mouse.wheel(0, 400);

        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      });

      test('without a list scrolling on its own inside the page', async ({ page }) => {
        const list = page.locator('.experiences-page__list');

        expect(
          await list.evaluate((element) => element.scrollHeight - element.clientHeight)
        ).toBeLessThanOrEqual(1);
      });
    });
  }
});

// The list and the detail keep a usable height on a low window or when zoomed in;
// the page scrolls instead of squeezing them (WCAG 1.4.4, 1.4.10).
const lowWindows = [
  { name: 'laptop', width: 1366, height: 620 },
  { name: 'low window', width: 1280, height: 360 }
];

test.describe('the projects page stays usable on a low computer window', () => {
  for (const size of lowWindows) {
    test.describe(size.name, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test('keeps the list and the detail tall enough and scrolls the page', async ({ page }) => {
        await openScreen(page, { name: 'en projects', url: '/en/projects' });

        for (const selector of ['app-project-sidebar', 'app-project-detail']) {
          const box = await page.locator(selector).boundingBox();
          expect(box, selector).not.toBeNull();
          expect(box!.height, selector).toBeGreaterThanOrEqual(384);
        }

        await page.locator('h1').click();
        await page.keyboard.press('End');
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await expect(page.locator('app-site-footer')).toBeInViewport();
      });
    });
  }
});
