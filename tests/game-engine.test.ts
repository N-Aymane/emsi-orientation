import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGame, GameSubmission, Program, type Instruction } from '../lib/games/logicflow';
import { Conversation, newConversation } from '../lib/contracts';
import { rankInterests } from '../lib/orientation';
const beginner: Instruction[] = [
  { op: 'while_clear', body: [{ op: 'forward' }] },
  { op: 'left' },
  { op: 'while_clear', body: [{ op: 'forward' }] },
];
const advanced: Instruction[] = [
  {
    op: 'until_goal',
    body: [
      { op: 'if_sample', body: [{ op: 'collect' }], otherwise: [] },
      { op: 'if_clear', body: [{ op: 'forward' }], otherwise: [{ op: 'left' }] },
    ],
  },
  { op: 'merge' },
];
function submission(
  program: Instruction[],
  difficulty: 'bac' | 'prepa' = 'bac',
  seed = 42,
): GameSubmission {
  return { engine: 'logicflow-v1', difficulty, seed, program };
}
test('reference programs pass deterministic layouts and advanced empty/duplicate registries', () => {
  for (const seed of [0, 1, 42, 999999])
    for (const difficulty of ['bac', 'prepa'] as const) {
      const input = submission(difficulty === 'bac' ? beginner : advanced, difficulty, seed);
      const a = evaluateGame(input);
      assert.deepEqual(a, evaluateGame(input));
      assert.equal(a.cases.filter((c) => c.success).length, 4);
      assert.equal(a.telemetry.score, 100);
      assert.equal(a.telemetry.velocity, null);
    }
});
test('interpreter bounds empty infinite loops and detects collision and incomplete programs', () => {
  assert.equal(evaluateGame(submission([{ op: 'until_goal', body: [] }])).diagnostic, 'step-limit');
  assert.equal(
    evaluateGame(submission([{ op: 'left' }, { op: 'forward' }])).diagnostic,
    'collision',
  );
  assert.equal(evaluateGame(submission([])).diagnostic, 'not-at-goal');
  assert.equal(evaluateGame(submission(beginner, 'prepa')).diagnostic, 'missing-data');
});
test('sorting budget distinguishes bubble sort on stress cases; absent sort is diagnosed', () => {
  const bubble = [...advanced.slice(0, -1), { op: 'bubble' } as Instruction];
  const result = evaluateGame(submission(bubble, 'prepa'));
  assert.equal(result.success, true);
  assert.equal(result.cases[1].diagnostic, 'sort-budget');
  assert.equal(evaluateGame(submission(advanced.slice(0, -1), 'prepa')).diagnostic, 'unsorted');
});
test('untrusted programs reject malformed or excessive structures before simulation', () => {
  assert.equal(Program.safeParse([{ op: 'eval', code: 'process.exit()' }]).success, false);
  assert.equal(
    Program.safeParse(Array.from({ length: 65 }, () => ({ op: 'forward' }))).success,
    false,
  );
  let nested: Instruction[] = [{ op: 'forward' }];
  for (let i = 0; i < 8; i++) nested = [{ op: 'repeat', count: 1, body: nested }];
  assert.equal(Program.safeParse(nested).success, false);
  assert.equal(Program.safeParse([{ op: 'repeat', count: -1, body: [] }]).success, false);
  assert.equal(GameSubmission.safeParse({ ...submission([]), seed: -1 }).success, false);
  assert.deepEqual(Program.parse([{ op: 'forward', injected: 'ignored' }]), [{ op: 'forward' }]);
  assert.deepEqual(Program.parse([{ op: 'forward', body: 'ignored', otherwise: null }]), [
    { op: 'forward' },
  ]);
});
test('old saves still load and software drafts/attempts round trip without influencing interest rank', () => {
  const session = newConversation();
  assert.equal(Conversation.safeParse(session).success, true);
  session.softwareDraft = submission(advanced, 'prepa');
  session.attempts = [
    {
      missionId: 'IIR',
      difficulty: 'prepa',
      answers: [],
      helpUsed: false,
      skipped: false,
      reflection: { enjoyment: 5, curiosity: 4, repeat: 3 },
      game: session.softwareDraft,
    },
  ];
  const a = rankInterests(session.attempts, 'fr');
  const restored = Conversation.parse(JSON.parse(JSON.stringify(session)));
  assert.deepEqual(restored.softwareDraft, session.softwareDraft);
  restored.attempts[0].game = submission([], 'prepa');
  assert.deepEqual(rankInterests(restored.attempts, 'fr'), a);
});
