import { test, expect } from '@playwright/test';
import { newConversation } from '../../lib/contracts';
const base = 'http://localhost:3000';
test('APIs validate input and require authentication for cloud data', async ({ request }) => {
  const invalid = await request.post(base + '/api/missions/evaluate', {
    data: { attempt: { answers: [999] } },
  });
  expect(invalid.status()).toBe(400);
  const conversation = await request.get(base + '/api/conversations');
  expect([401, 503]).toContain(conversation.status());
  const rejected = await request.post(base + '/api/orientation', {
    headers: { origin: 'https://untrusted.example' },
    data: {},
  });
  expect(rejected.status()).toBe(403);
  const c = newConversation();
  const report = await request.post(base + '/api/orientation', {
    data: { profile: c.profile, attempts: [] },
  });
  expect(report.status()).toBe(200);
  expect((await report.json()).provisional).toBe(true);
});
test('Small viewport supports mission, reflection and conversation keyboard flow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/explore');
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Un indice' }).click();
  await expect(page.locator('.hint')).toBeVisible();
  await page.getByRole('button', { name: 'Parler de mon ressenti' }).click();
  const first = page.locator('.rating-row input').first();
  await first.focus();
  await page.keyboard.press('Space');
  await expect(first).toBeChecked();
  await page.getByRole('button', { name: 'Garder mon retour' }).click();
  await page.getByRole('tab', { name: 'Conversation', exact: true }).click();
  await expect(page.locator('#chat-question')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: '.artifacts/mobile-dark-chat.png',
    fullPage: true,
    animations: 'disabled',
  });
});
