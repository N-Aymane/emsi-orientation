import { test, expect } from '@playwright/test';
import { newConversation } from '../../lib/contracts';
import { starterFactory } from '../../lib/games/factory';
import { domainIds } from '../../lib/contracts';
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

test('A short follow-up retrieves context from earlier student questions', async ({ request }) => {
  const data = payload('What is geotechnics?');
  data.messages.push({ id: crypto.randomUUID(), role: 'user', content: 'Yes', sourceIds: [] });
  const response = await request.post('/api/chat', { data });
  expect(await response.text()).toContain('"type":"done"');
  const capture = await (await request.get('http://127.0.0.1:4011/inspect')).json();
  expect(capture.messages[0].content).toMatch(/Retrieved context:[\s\S]*geotechn/i);
  expect(capture.messages.at(-1).content).toBe('Yes');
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

test('A failed explanation preserves the ranked report', async ({ request }) => {
  const c = newConversation();
  const response = await request.post('/api/orientation', {
    data: {
      ...payload('test-provider-failure'),
      profile: c.profile,
      attempts: [
        {
          missionId: 'GC',
          difficulty: 'bac',
          answers: [],
          helpUsed: false,
          skipped: false,
          reflection: { enjoyment: 4, curiosity: null, repeat: null },
        },
      ],
    },
  });
  expect(response.status()).toBe(200);
  const report = await response.json();
  expect(report.tracks[0].interest).toBe(4);
  expect(report.model).toBe('rules-v1');
  expect(report.narrative).toBe('');
});

test('Mission debrief receives saved design, feedback and recomputed diagnostics', async ({
  request,
}) => {
  const c = newConversation();
  const attempt = {
    missionId: 'GI',
    difficulty: 'bac',
    answers: [],
    helpUsed: true,
    skipped: false,
    reflection: { enjoyment: 2, curiosity: 5, repeat: 3 },
    factory: starterFactory('bac'),
  };
  const r = await request.post('/api/chat', {
    data: { profile: c.profile, messages: [], attempts: [attempt], followUpDomain: 'GI' },
  });
  expect(r.status()).toBe(200);
  expect(await r.text()).toContain('"type":"done"');
  const capture = await (await request.get('http://127.0.0.1:4011/inspect')).json();
  const system = capture.messages[0].content;
  expect(system).toContain('"focus":"GI"');
  expect(system).toContain('"enjoyment":2,"curiosity":5,"repeat":3');
  expect(system).toContain('"workers":{"cut":2,"assembly":2,"quality":2}');
  expect(system).toContain('Server-recomputed industrial practice results');
  expect(system).toContain('exactly ONE');
  expect(system).toContain('Only the latest saved submission');
  expect(system).toContain('"helpUsed":true');
  expect(capture.messages.at(-1).content).toContain('Application event');
  const invalid = await request.post('/api/chat', {
    data: {
      profile: c.profile,
      messages: [],
      attempts: [{ ...attempt, skipped: true }],
      followUpDomain: 'GI',
    },
  });
  expect(invalid.status()).toBe(400);
});

test('Report uses student debrief answers while preserving every deterministic rank', async ({
  request,
}) => {
  const c = newConversation();
  const attempts = domainIds.map((missionId, i) => ({
    missionId,
    difficulty: 'bac',
    answers: [],
    helpUsed: false,
    skipped: false,
    reflection: { enjoyment: i === 1 ? 5 : 3, curiosity: null, repeat: null },
  }));
  const messages = [
    {
      id: crypto.randomUUID(),
      role: 'user',
      sourceIds: [],
      content: 'I enjoyed balancing the workers, but I disliked checking every item.',
    },
  ];
  const r = await request.post('/api/orientation', {
    data: { profile: c.profile, attempts, messages },
  });
  const report = await r.json();
  expect(report.tracks[0].domain).toBe('GI');
  expect(report.tracks[0].interest).toBe(5);
  expect(report.tracks.slice(1).every((t: { rank: number }) => t.rank === 2)).toBe(true);
  const capture = await (await request.get('http://127.0.0.1:4011/inspect')).json();
  expect(capture.messages.at(-1).content).toContain(messages[0].content);
  expect(capture.messages.at(-1).content).toContain('Explain why each leading track');
});

test('Saving a reflection starts an assistant debrief without inventing a student message', async ({
  page,
}) => {
  const configuration = page.waitForResponse((r) => r.url().endsWith('/api/config'));
  await page.goto('/explore');
  expect((await (await configuration).json()).ai).toBe(true);
  await page.getByRole('button', { name: 'Entrer dans l’atelier' }).click();
  await page.getByRole('button', { name: 'Parler de mon ressenti' }).click();
  await page.locator('.reflection fieldset').first().locator('label').nth(4).click();
  const pending = page.waitForRequest(
    (r) => r.url().endsWith('/api/chat') && r.method() === 'POST',
  );
  await page.getByRole('button', { name: 'Garder mon retour' }).click();
  const data = (await pending).postDataJSON();
  expect(data.followUpDomain).toBe('GC');
  expect(data.attempts[0].reflection.enjoyment).toBe(5);
  expect(data.messages).toHaveLength(0);
  await expect(page.locator('.message-assistant').last()).toContainText('Test fixture');
  await expect(page.locator('.message-user')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.message-assistant').last()).toContainText('Test fixture');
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
