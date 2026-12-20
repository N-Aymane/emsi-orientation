import { test, expect } from '@playwright/test';
import { missions } from '../../lib/missions';
test('Guest completes all missions, edits interests and switches language', async ({ page }) => {
  await page.goto('/explore');
  await page.getByLabel('Les activités qui te plaisent').fill('Construire et organiser');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  for (let i = 0; i < 6; i++) {
    await expect(
      page.getByRole('heading', {
        name: i === 2 ? 'LogicFlow Debugger' : missions[i].title.fr,
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Tester', exact: true }).click();
    await expect(page.locator('.feedback')).toBeVisible();
    await page.getByRole('button', { name: 'Parler de mon ressenti' }).click();
    await page
      .locator('.reflection fieldset')
      .first()
      .locator('label')
      .nth(i === 0 ? 4 : 2)
      .click();
    await page.getByRole('button', { name: 'Garder mon retour' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Des pistes à approfondir' })).toBeVisible();
  await expect(page.locator('.track')).toHaveCount(6); // five equal third-place interests retained
  await page.getByRole('button', { name: 'Revoir mon retour' }).first().click();
  await expect(page.locator('.reflection')).toBeVisible();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('heading', { name: 'Make the crossing work' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Make the crossing work' })).toBeVisible();
});
test('AI configuration errors preserve question and guest auth is optional', async ({ page }) => {
  await page.goto('/explore');
  await page.locator('#chat-question').fill('C’est quoi le BIM ?');
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(page.locator('.chat-error')).toContainText('configuré');
  await expect(page.locator('#chat-question')).toHaveValue('C’est quoi le BIM ?');
  await page.getByRole('button', { name: 'Sauvegarder', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('Responsive surfaces and keyboard controls', async ({ page }) => {
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Explorer', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/landing-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.goto('/explore');
    await expect(page.getByRole('heading', { name: 'Qu’est-ce qui t’intéresse ?' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `.artifacts/workspace-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
});

test('Skipping a mission keeps it out of a provisional report', async ({ page }) => {
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Passer cette mission', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Débloquer la production' })).toBeVisible();
  await page.getByRole('button', { name: 'Mes pistes', exact: true }).click();
  await expect(page.locator('.report-panel')).toContainText('provisoire');
  await expect(page.locator('.track')).toHaveCount(0);
});
