import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { newConversation } from '../../lib/contracts';
import { starterFinance } from '../../lib/games/finance';
test('financial allocation, withdrawal, sensitivities, languages and drafts work together', async ({
  page,
}) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Génie financier', exact: true }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('retrait demandé', { timeout: 15000 });
  await expect(page.locator('.feedback')).toContainText('Statistiques annuelles indisponibles');
  await page.getByLabel('Actions fictives (%)', { exact: true }).fill('20');
  await page.getByLabel('Obligations fictives (%)', { exact: true }).fill('40');
  await page.getByLabel('Part des actions protégée par option').selectOption('0.5');
  await page.getByLabel('Rééquilibrage', { exact: false }).selectOption('never');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  await page.locator('.finance-replay input').fill('6');
  await expect(page.locator('.finance-example-values')).toContainText('15.00');
  await page
    .getByText('Positions et sensibilités de la trajectoire témoin', { exact: true })
    .click();
  await expect(page.getByRole('table')).toContainText('Delta');
  await expect(page.getByRole('table')).toContainText('Vega');
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const a11y = await new AxeBuilder({ page })
      .include('.finance-mission')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(a11y.violations).toEqual([]);
  }
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.reload();
  await expect(page.getByLabel('Fictional equities (%)', { exact: true })).toHaveValue('20');
  await expect(page.getByLabel('Leverage — preparatory mode')).toBeDisabled();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('heading', { name: 'Choose under uncertainty' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/finance-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});
test('preparatory portfolio recovers after API failure and detects unfunded option purchases', async ({
  page,
}) => {
  const c = newConversation();
  c.profile.level = 'prepa';
  c.stage = 'missions';
  c.activeMission = 'GF';
  c.financeDraft = {
    ...starterFinance('prepa'),
    equityPct: 20,
    bondPct: 40,
    hedge: 0.5,
    rebalance: 'never',
  };
  await page.addInitScript(
    (value) => localStorage.setItem('emsi-orientation-session-v1', JSON.stringify(value)),
    c,
  );
  await page.goto('/explore');
  await page.route('**/api/games/finance', (route) => route.abort());
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.finance-mission .error')).toContainText('portefeuille est conservé');
  await page.unroute('**/api/games/finance');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4', { timeout: 15000 });
  await page.getByLabel('Obligations fictives (%)', { exact: true }).fill('10');
  await page.getByLabel('Actions fictives (%)', { exact: true }).fill('90');
  await page.getByLabel('Levier — mode préparatoire').selectOption('2');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('primes et les frais');
});
test('financial API rejects impossible allocations and rebuilds its own market rules', async ({
  request,
}) => {
  const headers = { origin: 'http://localhost:3200' },
    s = starterFinance('bac');
  const invalid = await request.post('/api/games/finance', {
    headers,
    data: { ...s, equityPct: 80, bondPct: 80 },
  });
  expect(invalid.status()).toBe(400);
  const response = await request.post('/api/games/finance', {
    headers,
    data: { ...s, rules: { paths: 1, cashNeed: 0 }, results: { success: true } },
  });
  expect(response.status()).toBe(200);
  const r = await response.json();
  expect(r.rules.paths).toBe(128);
  expect(r.rules.cashNeed).toBe(15);
  expect(r.diagnostic).toBe('liquidity');
  expect(r.cases[0].meanReturn).toBeNull();
});
