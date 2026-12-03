import { expect, test } from '@playwright/test';
import { openScreen } from './support/screens';

test.use({ reducedMotion: 'reduce' });

// Content shown on hover can be hovered itself, and dismissed without moving away (WCAG 1.4.13).
test('a glossary tooltip stays open while the pointer moves onto it', async ({ page }) => {
  await openScreen(page, { name: 'en experiences', url: '/en/experiences' });
  const term = page.locator('app-experience-card app-info-term').first();
  const tooltip = term.getByRole('tooltip');

  await term.locator('.info-term__trigger').hover();
  await expect(tooltip).toBeVisible();

  const box = await tooltip.boundingBox();
  expect(box).not.toBeNull();
  // Small steps, as a hand moves: the pointer crosses the gap below the term.
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2, { steps: 15 });
  await page.waitForTimeout(500);
  await expect(tooltip).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
});
