import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, missions } from '../lib/missions';
import { rankInterests } from '../lib/orientation';
import { newConversation, Conversation, domainIds, type MissionAttempt } from '../lib/contracts';
import { retrieve, corpus } from '../lib/rag';
function attempt(
  id: MissionAttempt['missionId'],
  answers: number[],
  difficulty: 'bac' | 'prepa' = 'bac',
): MissionAttempt {
  return {
    missionId: id,
    answers,
    difficulty,
    helpUsed: false,
    skipped: false,
    reflection: { enjoyment: 4, curiosity: null, repeat: null },
  };
}
test('Each mission has a feasible solution at both levels', () => {
  const solutions = {
    GC: [
      [0, 2],
      [1, 2],
    ],
    GI: [
      [2, 2, 2],
      [2, 3, 2],
    ],
    IIR: [
      [0, 1, 2],
      [1, 4, 2],
    ],
    GESI: [
      [4, 3, 3],
      [4, 3, 3],
    ],
    IAII: [
      [0, 1, 1, 0],
      [0, 1, 1, 1],
    ],
    GF: [
      [1, 0],
      [1, 2],
    ],
  };
  for (const id of domainIds)
    for (const [n, level] of (['bac', 'prepa'] as const).entries())
      assert.equal(evaluate(attempt(id, solutions[id][n], level), 'fr').success, true, id + level);
});
test('Invalid answers are rejected and safety matters', () => {
  assert.throws(() => evaluate(attempt('GC', [99, 0]), 'en'));
  assert.equal(evaluate(attempt('IAII', [0, 1, 0, 1]), 'en').success, false);
  assert.equal(evaluate(attempt('IAII', [0, 1, 1, 0], 'prepa'), 'en').success, false);
});
test('Skipped and missing reflections never become zero', () => {
  const a = attempt('GC', [0, 2]);
  const b = { ...attempt('GI', [2, 2, 2]), skipped: true };
  const r = rankInterests([a, b], 'fr');
  assert.equal(r.tracks.length, 1);
  assert.equal(r.tracks[0].interest, 4);
  assert.equal(r.provisional, true);
});
test('Scores ignore technical performance, retain ties at third position', () => {
  const a = domainIds.slice(0, 4).map((id) =>
    attempt(
      id,
      missions.find((m) => m.id === id)!.fields.map((f) => f.initial),
    ),
  );
  const r = rankInterests(a, 'en');
  assert.equal(r.tracks.length, 4);
  assert.deepEqual(
    r.tracks.map((t) => t.rank),
    [1, 1, 1, 1],
  );
  a[0].answers = [99];
  assert.equal(rankInterests(a, 'en').tracks[0].interest, 4);
});
test('All-null reflections produce an empty provisional report', () => {
  const a = {
    ...attempt('GF', [0, 0]),
    reflection: { enjoyment: null, curiosity: null, repeat: null },
  };
  assert.equal(rankInterests([a], 'en').tracks.length, 0);
});
test('French and English questions retrieve relevant glossary material', () => {
  for (const query of ['C’est quoi la géotechnique ?', 'What is geotechnics?'])
    assert.ok(retrieve(query).some((p) => p.text.includes('foundations')));
  assert.ok(retrieve('tuition fees scholarship').some((p) => p.id === 'practical'));
  assert.ok(corpus.every((p) => p.kind === 'general' || p.sourceIds.length > 0));
});
test('Persisted sessions validate and limit input', () => {
  const c = newConversation();
  assert.ok(Conversation.safeParse(c).success);
  assert.equal(
    Conversation.safeParse({ ...c, profile: { ...c.profile, interests: 'x'.repeat(1201) } })
      .success,
    false,
  );
});
