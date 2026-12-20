import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { newConversation } from '../../lib/contracts';
test('software editor runs, replays, preserves drafts and switches language', async ({ page }) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Informatique et réseaux', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'LogicFlow Debugger' })).toBeVisible();
  await expect(page.locator('.blocklySvg').first()).toBeVisible();
  await page.getByRole('button', { name: 'Liste accessible', exact: true }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('pas encore atteint');
  await page.getByRole('button', { name: 'Un indice', exact: true }).click();
  await expect(page.locator('.hint')).toBeVisible();
  // Replace starter instruction with a general corridor solution using native controls.
  await page.getByRole('button', { name: 'Supprimer 1', exact: true }).click();
  await page.getByLabel('Ajouter une instruction').selectOption('while_clear');
  await page
    .locator('.logicflow-node')
    .first()
    .getByLabel('Ajouter une instruction')
    .selectOption('forward');
  await page.getByLabel('Ajouter une instruction').last().selectOption('left');
  await page.getByLabel('Ajouter une instruction').last().selectOption('while_clear');
  await page
    .locator('.logicflow-list > .logicflow-node')
    .last()
    .getByLabel('Ajouter une instruction')
    .selectOption('forward');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('Objectif atteint');
  await page.locator('.feedback input[type=range]').fill('0');
  await expect(page.locator('.feedback')).toContainText('étape 0');
  const accessibility = await new AxeBuilder({ page })
    .include('.logicflow')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('Goal reached');
  await page.reload();
  await page.getByRole('button', { name: 'Test', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('Goal reached');
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/logicflow-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});
test('game API rejects executable code and reproduces a submitted run', async ({ request }) => {
  const headers = { origin: 'http://localhost:3200' };
  const malformed = await request.post('/api/games/evaluate', {
    headers,
    data: { engine: 'logicflow-v1', difficulty: 'bac', seed: 42, program: [{ op: 'eval' }] },
  });
  expect(malformed.status()).toBe(400);
  const data = {
    engine: 'logicflow-v1',
    difficulty: 'bac',
    seed: 42,
    program: [{ op: 'until_goal', body: [] }],
  };
  const first = await request.post('/api/games/evaluate', { headers, data });
  expect(first.status()).toBe(200);
  const result = await first.json();
  expect(result.diagnostic).toBe('step-limit');
  const second = await request.post('/api/games/evaluate', { headers, data });
  expect(await second.json()).toEqual(result);
});

test('preparatory program survives an evaluation outage and passes all registry cases', async ({
  page,
}) => {
  const session = newConversation();
  session.profile.level = 'prepa';
  session.stage = 'missions';
  session.activeMission = 'IIR';
  session.softwareDraft = {
    engine: 'logicflow-v1',
    difficulty: 'prepa',
    seed: 42,
    program: [
      {
        op: 'until_goal',
        body: [
          { op: 'if_sample', body: [{ op: 'collect' }], otherwise: [] },
          { op: 'if_clear', body: [{ op: 'forward' }], otherwise: [{ op: 'left' }] },
        ],
      },
      { op: 'merge' },
    ],
  };
  await page.addInitScript(
    (value) => localStorage.setItem('emsi-orientation-session-v1', JSON.stringify(value)),
    session,
  );
  await page.goto('/explore');
  await expect(page.locator('.blocklySvg').first()).toBeVisible();
  await page.route('**/api/games/evaluate', (route) => route.abort());
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.logicflow .error')).toContainText('programme est conservé');
  await page.unroute('**/api/games/evaluate');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
  await expect(page.locator('.feedback')).toContainText('[2, 5, 8]');
  await page.getByRole('button', { name: 'Liste accessible', exact: true }).click();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('.feedback')).toContainText('4/4');
});
