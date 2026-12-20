import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AutomationSubmission,
  evaluateAutomation,
  starterAutomation,
  simulateAutomation,
  type AutomationSubmission as Submission,
} from '../lib/games/automation';
import { Conversation, newConversation } from '../lib/contracts';
import { rankInterests } from '../lib/orientation';
function solution(difficulty: 'bac' | 'prepa'): Submission {
  return {
    ...starterAutomation(difficulty),
    metalRoute: 'left',
    otherRoute: 'right',
    debounceScans: difficulty === 'bac' ? 3 : 4,
    pulseScans: difficulty === 'bac' ? 3 : 4,
    interlock: true,
  };
}
test('automation reference rules sort every item at both levels reproducibly', () => {
  for (const difficulty of ['bac', 'prepa'] as const) {
    const s = solution(difficulty),
      r = evaluateAutomation(s);
    assert.equal(r.success, true);
    assert.deepEqual(r, evaluateAutomation(s));
    for (const c of r.cases) {
      assert.equal(c.correct, r.rules.batch);
      assert.equal(c.processed, r.rules.batch);
      assert.equal(c.rejected, 0);
      assert.equal(c.collisions, 0);
      assert.equal(c.overlaps, 0);
      assert.ok(c.frames.length <= 421);
      assert.equal(c.frames.at(-1)?.state, 'idle');
    }
    assert.equal(r.telemetry.velocity, null);
  }
});
test('stop is latched, early reset is ignored, reset alone cannot restart and homing follows start', () => {
  const c = simulateAutomation(solution('prepa'), 2),
    names = c.events.map((e) => e.code);
  for (const event of [
    'emergency_pressed',
    'outputs_stopped',
    'reset_ignored',
    'emergency_released',
    'reset_accepted',
    'start_accepted',
    'homing',
  ])
    assert.ok(names.includes(event));
  assert.ok(names.indexOf('reset_accepted') < names.indexOf('start_accepted'));
  assert.ok(names.indexOf('start_accepted') < names.indexOf('homing'));
  for (const f of c.frames.filter((f) => f.latched)) {
    assert.equal(f.left || f.right || f.home || f.belt, false);
  }
  assert.ok(c.frames.some((f) => f.state === 'ready' && !f.start && f.latched));
  assert.equal(c.unsafeScans, 0);
  assert.equal(c.unexpectedRestarts, 0);
  assert.equal(c.recoveryFaults, 0);
});
test('noise filtering, cell admission, exclusive outputs and stroke length affect different scenarios', () => {
  const s = solution('bac');
  assert.equal(evaluateAutomation({ ...s, debounceScans: 0 }).cases[1].diagnostic, 'routing');
  assert.equal(evaluateAutomation({ ...s, gate: 'free' }).cases[1].diagnostic, 'collision');
  assert.equal(evaluateAutomation({ ...s, interlock: false }).cases[3].diagnostic, 'interlock');
  assert.equal(evaluateAutomation({ ...s, pulseScans: 2 }).cases[3].diagnostic, 'stroke');
  const c = evaluateAutomation(s).cases[3];
  assert.ok(c.prevented > 0);
  assert.ok(c.frames.some((f) => f.metal && f.other && !f.left && !f.right));
});
test('unsafe stop priority, automatic restart and unconfirmed recovery cannot pass', () => {
  const s = solution('bac');
  assert.equal(
    evaluateAutomation({ ...s, emergencyPriority: false }).cases[2].diagnostic,
    'emergency',
  );
  assert.equal(evaluateAutomation({ ...s, restart: 'automatic' }).cases[2].diagnostic, 'restart');
  assert.equal(evaluateAutomation({ ...s, recovery: 'resume' }).cases[2].diagnostic, 'recovery');
});
test('holding rules time out within a bounded run and invalid controller values are rejected', () => {
  const s = solution('bac'),
    c = simulateAutomation({ ...s, metalRoute: 'hold' });
  assert.equal(c.diagnostic, 'deadlock');
  assert.equal(c.scans, 2000);
  assert.ok(c.frames.length <= 421);
  for (const bad of [
    { debounceScans: -1 },
    { pulseScans: 999 },
    { metalRoute: 'eval' },
    { restart: 'unknown' },
  ])
    assert.equal(AutomationSubmission.safeParse({ ...s, ...bad }).success, false);
  assert.deepEqual(AutomationSubmission.parse({ ...s, rules: { batch: 1 }, score: 100 }), s);
});
test('automation drafts and attempts persist without changing self-reported interests', () => {
  const c = newConversation();
  c.automationDraft = solution('bac');
  c.attempts = [
    {
      missionId: 'IAII',
      difficulty: 'bac',
      answers: [],
      skipped: false,
      helpUsed: false,
      reflection: { enjoyment: 4, curiosity: 5, repeat: 3 },
      automation: c.automationDraft,
    },
  ];
  const report = rankInterests(c.attempts, 'fr'),
    restored = Conversation.parse(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(restored.automationDraft, c.automationDraft);
  restored.attempts[0].automation = starterAutomation('bac');
  assert.deepEqual(rankInterests(restored.attempts, 'fr'), report);
});
