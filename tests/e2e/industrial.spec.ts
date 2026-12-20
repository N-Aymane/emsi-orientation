import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { newConversation } from '../../lib/contracts';
import { starterFactory } from '../../lib/games/factory';
test('industrial staffing, replay, quality feedback, languages and drafts work together', async ({
  page,
}) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Génie industriel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Débloquer la production' })).toBeVisible();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('inoccupée');
  await page.getByLabel('Découpe', { exact: true }).fill('1');
  await page.getByLabel('Contrôle qualité', { exact: true }).fill('1');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  await page.locator('.factory-replay input').fill('0');
  await expect(page.locator('.factory-board')).toContainText('0 expédiées');
  await page.getByText('Où part le temps des postes ?', { exact: true }).click();
  await expect(page.getByRole('table')).toContainText('Bloqué');
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const accessibility = await new AxeBuilder({ page })
      .include('.factory-mission')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(accessibility.violations).toEqual([]);
  }
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.reload();
  await expect(page.getByLabel('Cutting', { exact: true })).toHaveValue('1');
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('heading', { name: 'Unblock production' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/factory-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.getByLabel('Inspection policy').selectOption('sample');
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('escaped inspection');
});
test('industrial preparatory line recovers from outage and routing can be corrected by keyboard', async ({
  page,
}) => {
  const session = newConversation();
  session.profile.level = 'prepa';
  session.stage = 'missions';
  session.activeMission = 'GI';
  session.factoryDraft = {
    ...starterFactory('prepa'),
    workers: { cut: 2, assembly: 3, quality: 2 },
  };
  await page.addInitScript(
    (value) => localStorage.setItem('emsi-orientation-session-v1', JSON.stringify(value)),
    session,
  );
  await page.goto('/explore');
  await page.route('**/api/games/factory', (route) => route.abort());
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.factory-mission .error')).toContainText('ligne est conservée');
  await page.unroute('**/api/games/factory');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4', { timeout: 15000 });
  const earlier = page.getByRole('button', { name: 'Avancer Assemblage', exact: true });
  await earlier.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.factory-line > li').first()).toContainText('Assemblage');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('ordre des postes est incorrect');
  await page.getByRole('button', { name: 'Avancer Découpe', exact: true }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
});
test('factory API rejects unbounded resources and rebuilds its own rules', async ({ request }) => {
  const headers = { origin: 'http://localhost:3200' },
    valid = starterFactory('bac');
  const invalid = await request.post('/api/games/factory', {
    headers,
    data: { ...valid, buffers: [999, 999] },
  });
  expect(invalid.status()).toBe(400);
  const response = await request.post('/api/games/factory', {
    headers,
    data: { ...valid, rules: { batch: 1, budget: 100000 }, telemetry: { score: 100 } },
  });
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.rules.batch).toBe(1000);
  expect(result.rules.budget).toBe(90);
  expect(result.diagnostic).toBe('utilization');
});
