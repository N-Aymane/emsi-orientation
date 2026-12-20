import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateTruss,
  referenceTruss,
  starterTruss,
  solveLinear,
  TrussSubmission,
} from '../lib/games/truss';
import { Conversation, newConversation } from '../lib/contracts';
import { rankInterests } from '../lib/orientation';
test('linear solve matches an analytical two-spring system and rejects a mechanism', () => {
  assert.deepEqual(
    solveLinear(
      [
        [2, -1],
        [-1, 1],
      ],
      [1, 0],
    ),
    [1, 1],
  );
  assert.equal(
    solveLinear(
      [
        [1, -1],
        [-1, 1],
      ],
      [1, 0],
    ),
    null,
  );
});
test('reference trusses pass both levels deterministically and reactions balance applied forces', () => {
  for (const difficulty of ['bac', 'prepa'] as const) {
    const input = referenceTruss(difficulty),
      result = evaluateTruss(input);
    assert.equal(result.success, true);
    assert.deepEqual(result, evaluateTruss(input));
    for (const c of result.cases) {
      const vertical = c.reactions
        .filter((r) => r.dof % 2 === 1)
        .reduce((sum, r) => sum + r.forceN, 0);
      assert.ok(Math.abs(vertical - c.loadKN * 1000 - result.massKG * 9.81) < 1e-6);
      const horizontal = c.reactions.find((r) => r.dof === 0)!.forceN;
      assert.ok(Math.abs(horizontal + (c.id === 'lateral' ? c.loadKN * 1000 * 0.15 : 0)) < 1e-6);
      assert.ok(c.deflectionMM !== null && c.deflectionMM > 0 && c.deflectionMM < result.limitMM);
    }
    assert.equal(result.telemetry.velocity, null);
  }
});
test('missing triangles are unstable, increasing section raises cost and lowers deflection', () => {
  assert.equal(evaluateTruss(starterTruss('bac')).diagnostic, 'unstable');
  const base = referenceTruss(),
    light = evaluateTruss(base);
  const heavy = evaluateTruss({
    ...base,
    members: base.members.map((m) => ({ ...m, section: 'heavy' })),
  });
  assert.equal(heavy.diagnostic, 'budget');
  assert.ok(heavy.cost > light.cost);
  assert.ok(heavy.cases[0].deflectionMM! < light.cases[0].deflectionMM!);
  const disconnected = { ...base, members: base.members.filter((m) => m.a !== 4 && m.b !== 4) };
  assert.equal(evaluateTruss(disconnected).diagnostic, 'unstable');
  assert.equal(evaluateTruss(disconnected).cases[0].deflectionMM, null);
  assert.deepEqual(evaluateTruss(disconnected).cases[0].members, []);
});
test('geometry and slenderness expose overload failures that base load alone misses', () => {
  const input = referenceTruss('prepa');
  const shallow = evaluateTruss({
    ...input,
    height: 1,
    members: input.members.map((m) => ({ ...m, section: 'light' })),
  });
  assert.equal(shallow.cases[0].success, true);
  assert.equal(shallow.cases[2].diagnostic, 'overstress');
  assert.ok(shallow.cases[2].members.some((m) => m.forceKN < 0 && m.utilization > 1));
  assert.equal(shallow.telemetry.resilience, 50);
});
test('validation rejects duplicate, self-linked, nonexistent and excessive members', () => {
  const input = referenceTruss();
  for (const member of [
    { a: 0, b: 0, section: 'light' },
    { a: 1, b: 0, section: 'light' },
    { a: 0, b: 7, section: 'light' },
  ]) {
    assert.equal(
      TrussSubmission.safeParse({ ...input, members: [...input.members, member] }).success,
      false,
    );
  }
  assert.equal(TrussSubmission.safeParse({ ...input, height: 0 }).success, false);
  assert.equal(
    TrussSubmission.safeParse({ ...input, members: Array(22).fill(input.members[0]) }).success,
    false,
  );
});
test('truss drafts and attempts persist and never change self-reported rankings', () => {
  const session = newConversation();
  session.trussDraft = referenceTruss();
  session.attempts = [
    {
      missionId: 'GC',
      difficulty: 'bac',
      answers: [],
      helpUsed: false,
      skipped: false,
      reflection: { enjoyment: 4, curiosity: 5, repeat: 3 },
      truss: session.trussDraft,
    },
  ];
  const expected = rankInterests(session.attempts, 'fr');
  const restored = Conversation.parse(JSON.parse(JSON.stringify(session)));
  restored.attempts[0].truss = starterTruss('bac');
  assert.deepEqual(rankInterests(restored.attempts, 'fr'), expected);
  assert.deepEqual(restored.trussDraft, session.trussDraft);
});
