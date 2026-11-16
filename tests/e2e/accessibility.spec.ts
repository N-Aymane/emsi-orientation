import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('Landing, profile and mission pass automated accessibility checks in both themes', async ({
  page,
}) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/');
    let result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(result.violations).toEqual([]);
    await page.goto('/explore');
    await expect(page.getByRole('heading', { name: 'Qu’est-ce qui t’intéresse ?' })).toBeVisible();
    result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(result.violations).toEqual([]);
    await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
    result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(result.violations).toEqual([]);
    await page.screenshot({
      path: `.artifacts/mission-${colorScheme}.png`,
      animations: 'disabled',
      fullPage: true,
    });
    await page.evaluate(() => localStorage.removeItem('emsi-orientation-session-v1'));
  }
});
