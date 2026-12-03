import { expect, test } from '@playwright/test';
import { openScreen, screens } from './support/screens';

// Motion that starts on its own must stop within 5 seconds, or offer a pause (WCAG 2.2.2).
// The visitor's motion setting is left as is here: the animations play.
test.describe('nothing moves for ever once a screen has loaded (2.2.2)', () => {
  for (const screen of screens) {
    test(screen.name, async ({ page }) => {
      await openScreen(page, screen);

      const endless = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((animation) => animation.effect?.getComputedTiming().iterations === Infinity)
          .map((animation) => {
            const target = (animation.effect as KeyframeEffect | null)?.target;
            const name = (animation as CSSAnimation).animationName ?? animation.id;
            return `${target instanceof Element ? target.className : '?'}: ${name}`;
          })
      );
      expect(endless).toEqual([]);
    });
  }
});
