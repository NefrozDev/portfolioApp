import { expect, test } from '@playwright/test';
import { axeViolations } from './support/axe';
import { openScreen, pages, screens } from './support/screens';

// Every state in English and French, and every page in the other four languages too:
// a translated name can stop containing the visible text (2.5.3).
const axeScreens = [...screens, ...['nl', 'de', 'es', 'it'].flatMap(pages)];

test.describe('every screen meets the automated WCAG 2.2 AA rules', () => {
  // Still frames: a colour check must not land halfway through an animation.
  test.use({ reducedMotion: 'reduce' });

  for (const screen of axeScreens) {
    test(screen.name, async ({ page }) => {
      await openScreen(page, screen);

      expect(await axeViolations(page)).toEqual([]);
    });
  }
});
