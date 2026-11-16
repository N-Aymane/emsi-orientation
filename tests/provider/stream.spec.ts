import { test, expect } from '@playwright/test';
import { newConversation } from '../../lib/contracts';
function payload(content: string) {
  return {
    profile: newConversation().profile,
    messages: [{ id: crypto.randomUUID(), role: 'user', content, sourceIds: [] }],
    attempts: [],
  };
}
test('Compatible provider receives RAG and streams NDJSON through the real route', async ({
  request,
}) => {
  const r = await request.post('/api/chat', { data: payload('What is geotechnics?') });
  expect(r.status()).toBe(200);
  const lines = (await r.text())
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x));
  expect(lines.at(-1).type).toBe('done');
  expect(
    lines
      .filter((x) => x.type === 'delta')
      .map((x) => x.text)
      .join(''),
  ).toContain('foundations');
  const capture = await (await request.get('http://127.0.0.1:4011/inspect')).json();
  expect(capture.model).toBe('test-model');
  expect(capture.messages[0].content).toContain('Retrieved context');
  expect(capture.messages[0].content).toContain('general');
  expect(capture.max_tokens ?? capture.max_completion_tokens).toBe(900);
});
test('Provider failures become explicit stream errors', async ({ request }) => {
  const r = await request.post('/api/chat', { data: payload('test-provider-failure') });
  expect(await r.text()).toContain('GENERATION_INTERRUPTED');
});
test('Server narrative does not modify deterministic rankings', async ({ request }) => {
  const c = newConversation();
  const r = await request.post('/api/orientation', {
    data: {
      profile: c.profile,
      attempts: [
        {
          missionId: 'GC',
          difficulty: 'bac',
          answers: [0, 0],
          helpUsed: false,
          skipped: false,
          reflection: { enjoyment: 5, curiosity: null, repeat: null },
        },
      ],
    },
  });
  const report = await r.json();
  expect(report.tracks[0].domain).toBe('GC');
  expect(report.tracks[0].interest).toBe(5);
  expect(report.model).toBe('test-model');
  expect(report.narrative).toContain('Test fixture');
});

test('Browser displays complete streamed output and preserves interrupted questions', async ({
  page,
}) => {
  await page.goto('/explore');
  await page.locator('#chat-question').fill('What is geotechnics?');
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(page.locator('.message-assistant').last()).toContainText('soil and foundations');
  await expect(page.locator('.message-assistant .sources')).toBeVisible();
  await page.locator('#chat-question').fill('test-interruption');
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(page.locator('.chat-error')).toBeVisible();
  await expect(page.locator('#chat-question')).toHaveValue('test-interruption');
  await expect(page.locator('.message-assistant')).toHaveCount(1);
});

test('Request budgets and body limits are enforced', async ({ request }) => {
  const c = newConversation();
  const oversized = await request.post('/api/chat', {
    data: { ...payload('x'), extra: 'x'.repeat(130000) },
  });
  expect(oversized.status()).toBe(413);
  let limited = false;
  for (let i = 0; i < 32; i++) {
    const response = await request.post('/api/orientation', {
      headers: { 'x-forwarded-for': 'test-limiter-isolated' },
      data: { profile: c.profile, attempts: [] },
    });
    if (response.status() === 429) {
      limited = true;
      break;
    }
  }
  expect(limited).toBe(true);
});
