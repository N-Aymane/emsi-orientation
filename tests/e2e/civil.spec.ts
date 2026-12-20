import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('civil mission supports accessible construction, load inspection and draft recovery', async ({
  page,
}) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('Structure instable');
  await page.getByText('Exemple guidé et règles', { exact: true }).click();
  await page.getByRole('button', { name: 'Charger l’exemple à compléter' }).click();
  // Complete the two missing upper chords entirely with native select controls.
  await page.getByLabel('Départ').selectOption('4');
  await page.getByLabel('Arrivée').selectOption('5');
  await page.getByRole('button', { name: 'Ajouter la barre', exact: true }).click();
  await page.getByLabel('Départ').selectOption('5');
  await page.getByLabel('Arrivée').selectOption('6');
  await page.getByRole('button', { name: 'Ajouter la barre', exact: true }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  await page.getByLabel('Cas de charge à examiner').selectOption('3');
  await page.getByLabel('Afficher les déplacements amplifiés').check();
  await expect(page.locator('.truss-displaced')).toHaveCount(11);
  await page.getByText('Efforts dans les barres', { exact: true }).click();
  await expect(page.getByRole('table')).toContainText('Compression');
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const result = await new AxeBuilder({ page })
      .include('.truss-mission')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  }
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('heading', { name: 'Make the crossing work' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/truss-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});
test('node selection creates members and duplicate bars are explained', async ({ page }) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Nœud E,', exact: false }).click();
  await page.getByRole('button', { name: 'Nœud F,', exact: false }).click();
  await page.getByRole('button', { name: 'Nœud E,', exact: false }).click();
  await page.getByRole('button', { name: 'Nœud F,', exact: false }).click();
  await expect(page.locator('.truss-mission .error')).toContainText('sans barre existante');
  await page.getByText('Modifier les barres', { exact: false }).click();
  await expect(page.getByRole('button', { name: 'Supprimer E–F', exact: true })).toBeVisible();
});
test('civil evaluation rejects forged geometry and invalid members', async ({ request }) => {
  const response = await request.post('/api/games/truss', {
    headers: { origin: 'http://localhost:3200' },
    data: {
      engine: 'truss-v1',
      difficulty: 'bac',
      height: 2,
      members: [{ a: 0, b: 8, section: 'heavy' }],
    },
  });
  expect(response.status()).toBe(400);
});
