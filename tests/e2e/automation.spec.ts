import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { newConversation } from '../../lib/contracts';
import { starterAutomation } from '../../lib/games/automation';
test('sorting rules, stop log, replay, languages and drafts work together', async ({ page }) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Automatisme industriel', exact: true }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  // The first request also compiles this route in the development test server.
  await expect(page.locator('.feedback')).toContainText('mauvais bac', { timeout: 15000 });
  await page.getByLabel('Si métal').selectOption('left');
  await page.getByLabel('Si autre matériau').selectOption('right');
  await page.getByLabel('Validation de présence').selectOption('3');
  await page.getByLabel('Durée de poussée').selectOption('3');
  const interlock = page.getByLabel('Interdire deux poussoirs simultanés');
  await interlock.focus();
  await page.keyboard.press('Space');
  await expect(interlock).toBeChecked();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  await page.getByLabel('Scénario à examiner').selectOption('2');
  await page.getByText('Journal des événements du scénario', { exact: true }).click();
  await expect(page.getByRole('table')).toContainText('Acquittement ignoré pendant l’arrêt');
  await expect(page.getByRole('table')).toContainText('Acquittement accepté, sans départ');
  await expect(page.getByRole('table')).toContainText('Commande de départ acceptée');
  const log = page.getByRole('region', { name: 'Journal défilant du scénario' });
  await log.focus();
  await page.keyboard.press('End');
  await expect.poll(() => log.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  await page.locator('.automation-replay input').fill('0');
  await expect(page.locator('.automation-cell-top')).toContainText('Attente');
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const a11y = await new AxeBuilder({ page })
      .include('.automation-mission')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(a11y.violations).toEqual([]);
  }
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('heading', { name: 'Give the right instruction' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/automation-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.getByLabel('After the stop is released').selectOption('automatic');
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('without a separate start command');
});
test('preparatory automation recovers from an API outage and reveals an infeed collision', async ({
  page,
}) => {
  const c = newConversation();
  c.profile.level = 'prepa';
  c.stage = 'missions';
  c.activeMission = 'IAII';
  c.automationDraft = {
    ...starterAutomation('prepa'),
    metalRoute: 'left',
    otherRoute: 'right',
    debounceScans: 4,
    pulseScans: 4,
    interlock: true,
  };
  await page.addInitScript(
    (value) => localStorage.setItem('emsi-orientation-session-v1', JSON.stringify(value)),
    c,
  );
  await page.goto('/explore');
  await page.route('**/api/games/automation', (route) => route.abort());
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.automation-mission .error')).toContainText('règles sont conservées');
  await page.unroute('**/api/games/automation');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4', { timeout: 15000 });
  await page.getByLabel('Admission des colis').selectOption('free');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('cellule est occupée');
});
test('automation API bounds controller settings and rejects forged stop results', async ({
  request,
}) => {
  const headers = { origin: 'http://localhost:3200' },
    rules = starterAutomation('bac');
  const invalid = await request.post('/api/games/automation', {
    headers,
    data: { ...rules, pulseScans: 999 },
  });
  expect(invalid.status()).toBe(400);
  const response = await request.post('/api/games/automation', {
    headers,
    data: {
      ...rules,
      metalRoute: 'left',
      otherRoute: 'right',
      debounceScans: 3,
      pulseScans: 3,
      interlock: true,
      emergencyPriority: false,
      results: { unsafeScans: 0 },
      limits: { batch: 0 },
    },
  });
  expect(response.status()).toBe(200);
  const r = await response.json();
  expect(r.rules.batch).toBe(24);
  expect(r.cases[2].diagnostic).toBe('emergency');
  expect(r.cases[2].unsafeScans).toBeGreaterThan(0);
});
