import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FactorySubmission,
  evaluateFactory,
  starterFactory,
  simulateFactory,
} from '../lib/games/factory';
import { Conversation, newConversation } from '../lib/contracts';
import { rankInterests } from '../lib/orientation';
function solution(difficulty: 'bac' | 'prepa') {
  return {
    ...starterFactory(difficulty),
    workers:
      difficulty === 'bac'
        ? { cut: 1, assembly: 2, quality: 1 }
        : { cut: 2, assembly: 3, quality: 2 },
  };
}
test('industrial reference lines finish all four cases at both levels deterministically', () => {
  for (const difficulty of ['bac', 'prepa'] as const) {
    const input = solution(difficulty),
      r = evaluateFactory(input);
    assert.equal(r.success, true);
    assert.deepEqual(r, evaluateFactory(input));
    for (const c of r.cases) {
      assert.equal(c.produced + c.rejected, 1000);
      assert.equal(c.released, 1000);
      assert.equal(c.escaped, 0);
      assert.ok(c.ppm >= r.rules.targetPPM);
      assert.ok(c.utilization >= 0.82 && c.utilization <= 1);
    }
    assert.equal(r.frames.at(-1)?.wip, 0);
    assert.equal(r.telemetry.velocity, null);
  }
});
test('queues conserve every item, respect capacities and expose blocking/starvation', () => {
  const input = starterFactory('prepa'),
    r = simulateFactory(input);
  for (const f of r.frames) {
    assert.equal(
      f.wip,
      f.queues.reduce((sum, n) => sum + n, 0) + f.active.reduce((sum, n) => sum + n, 0),
    );
    assert.ok(f.queues.every((n, i) => n >= 0 && n <= input.buffers[i]));
  }
  assert.ok(r.stations.find((s) => s.id === 'cut')!.blocked > 0);
  assert.ok(r.stations.find((s) => s.id === 'quality')!.starved > 0);
  assert.equal(evaluateFactory(input).bottleneck, 'assembly');
});
test('understaffing, idle capacity, sampling, team limits and wrong routing have distinct diagnostics', () => {
  assert.equal(evaluateFactory(starterFactory('bac')).diagnostic, 'utilization');
  assert.equal(evaluateFactory(starterFactory('prepa')).diagnostic, 'throughput');
  const base = solution('bac');
  assert.equal(evaluateFactory({ ...base, inspection: 'sample' }).diagnostic, 'quality');
  assert.ok(evaluateFactory({ ...base, inspection: 'sample' }).cases[0].escaped > 0);
  assert.equal(
    evaluateFactory({ ...base, workers: { cut: 4, assembly: 4, quality: 4 } }).diagnostic,
    'team',
  );
  assert.equal(
    evaluateFactory({ ...base, order: ['quality', 'cut', 'assembly'] }).diagnostic,
    'routing',
  );
  assert.ok(evaluateFactory(base).cases[1].tick > evaluateFactory(base).cases[0].tick);
});
test('factory schema bounds input and strips client-supplied scoring rules', () => {
  const base = solution('bac');
  assert.equal(
    FactorySubmission.safeParse({ ...base, order: ['cut', 'cut', 'quality'] }).success,
    false,
  );
  assert.equal(FactorySubmission.safeParse({ ...base, buffers: [0, 100000] }).success, false);
  assert.equal(
    FactorySubmission.safeParse({ ...base, workers: { ...base.workers, cut: 999 } }).success,
    false,
  );
  assert.deepEqual(FactorySubmission.parse({ ...base, rules: { batch: 0 }, score: 100 }), base);
});
test('factory drafts and attempts persist without changing interest ranking', () => {
  const session = newConversation();
  session.factoryDraft = solution('bac');
  session.attempts = [
    {
      missionId: 'GI',
      difficulty: 'bac',
      answers: [],
      skipped: false,
      helpUsed: false,
      reflection: { enjoyment: 5, curiosity: 3, repeat: 4 },
      factory: session.factoryDraft,
    },
  ];
  const expected = rankInterests(session.attempts, 'fr');
  const restored = Conversation.parse(JSON.parse(JSON.stringify(session)));
  assert.deepEqual(restored.factoryDraft, session.factoryDraft);
  restored.attempts[0].factory = starterFactory('bac');
  assert.deepEqual(rankInterests(restored.attempts, 'fr'), expected);
});
