import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { newConversation } from '../../lib/contracts';
import { starterCircuit } from '../../lib/games/circuit';
test('electrical divider can be built with native controls, probed and restored in both languages', async ({
  page,
}) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Génie électrique', exact: true }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('entre 5 et 7 V');
  const connect = page.getByRole('button', { name: 'Connecter le composant', exact: true });
  await connect.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  await page.getByLabel('Cas à sonder').selectOption('2');
  await expect(page.locator('.circuit-measures')).toContainText('6.44 V');
  await page.getByText('Observer le démarrage nominal', { exact: true }).click();
  await page.locator('.circuit-transient input').fill('0');
  await expect(page.locator('.circuit-transient')).toContainText('0.00 s · 0.00 V');
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const a11y = await new AxeBuilder({ page })
      .include('.circuit-mission')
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
    await page.getByRole('heading', { name: 'Balance the energy' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/circuit-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.getByLabel('Component', { exact: false }).first().selectOption('wire');
  await page.getByRole('button', { name: 'Terminal Supply', exact: true }).click();
  await page.getByRole('button', { name: 'Terminal Ground', exact: true }).click();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('Direct short circuit');
  await expect(page.locator('.circuit-measures')).toHaveCount(0);
});
test('preparatory RC filtering survives an API failure and exposes an excessive capacitor', async ({
  page,
}) => {
  const session = newConversation();
  session.profile.level = 'prepa';
  session.stage = 'missions';
  session.activeMission = 'GESI';
  const circuit = starterCircuit('prepa');
  circuit.components.push({ kind: 'resistor', a: 2, b: 1, value: 1000 });
  session.circuitDraft = circuit;
  await page.addInitScript(
    (value) => localStorage.setItem('emsi-orientation-session-v1', JSON.stringify(value)),
    session,
  );
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('pas assez atténué');
  await page.getByLabel('Composant', { exact: false }).first().selectOption('capacitor');
  await page.getByRole('button', { name: 'Connecter le composant', exact: true }).click();
  await page.route('**/api/games/circuit', (route) => route.abort());
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.circuit-mission .error')).toContainText('circuit est conservé');
  await page.unroute('**/api/games/circuit');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4', { timeout: 15000 });
  await page.getByText('Modifier les composants', { exact: false }).click();
  await page.getByLabel('Valeur du composant 3').selectOption('470');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('trop longtemps');
});
test('circuit API rejects invalid parts and does not trust client-supplied limits', async ({
  request,
}) => {
  const headers = { origin: 'http://localhost:3200' },
    circuit = starterCircuit('bac');
  const invalid = await request.post('/api/games/circuit', {
    headers,
    data: { ...circuit, components: [{ kind: 'resistor', a: 0, b: 2, value: 0 }] },
  });
  expect(invalid.status()).toBe(400);
  const response = await request.post('/api/games/circuit', {
    headers,
    data: {
      ...circuit,
      components: [{ kind: 'wire', a: 0, b: 1 }],
      rules: { currentLimitA: 999 },
      score: 100,
    },
  });
  expect(response.status()).toBe(200);
  const r = await response.json();
  expect(r.diagnostic).toBe('short');
  expect(r.rules.currentLimitA).toBe(0.05);
  expect(r.cases[0].sourceCurrentA).toBeNull();
});
