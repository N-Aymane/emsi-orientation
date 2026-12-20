import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CircuitSubmission, evaluateCircuit, starterCircuit } from '../lib/games/circuit';
import { Conversation, newConversation } from '../lib/contracts';
import { rankInterests } from '../lib/orientation';
function solution(difficulty: 'bac' | 'prepa'): CircuitSubmission {
  const s = starterCircuit(difficulty);
  s.components.push({ kind: 'resistor', a: 2, b: 1, value: 1000 });
  if (difficulty === 'prepa') s.components.push({ kind: 'capacitor', a: 2, b: 1, value: 100 });
  return s;
}
test('both circuit levels pass four cases reproducibly with finite results', () => {
  for (const d of ['bac', 'prepa'] as const) {
    const s = solution(d),
      r = evaluateCircuit(s);
    assert.equal(r.success, true);
    assert.deepEqual(r, evaluateCircuit(s));
    assert.equal(r.cases.length, 4);
    assert.equal(r.telemetry.velocity, null);
    for (const c of r.cases) {
      assert.ok(Number.isFinite(c.outputV));
      assert.ok(Number.isFinite(c.sourceCurrentA));
      assert.ok(Number.isFinite(c.inputPowerW));
    }
  }
});
test('loaded divider matches analytic voltage, input power and current conservation', () => {
  const r = evaluateCircuit(solution('bac')).cases[0];
  const parallel = 1 / (1 / 1000 + 1 / 10000),
    expected = (12 * parallel) / (1000 + parallel);
  assert.ok(Math.abs(r.outputV! - expected) < 1e-10);
  assert.ok(Math.abs(r.sourceCurrentA! - r.parts[1].currentA - r.outputV! / 10000) < 1e-10);
  const dissipation = r.parts.reduce((sum, p) => sum + p.powerW, 0) + r.outputV! ** 2 / 10000;
  assert.ok(Math.abs(r.inputPowerW! - dissipation) < 1e-10);
});
test('RC frequency response and step settling match a first-order analytical circuit', () => {
  const r = evaluateCircuit(solution('prepa')).cases[0],
    effectiveR = 1 / (1 / 1000 + 1 / 1000 + 1 / 10000),
    tau = effectiveR * 100e-6;
  const expectedGain = 1 / Math.sqrt(1 + (2 * Math.PI * 10 * tau) ** 2);
  assert.ok(Math.abs(r.rippleRatio! - expectedGain) < 1e-10);
  assert.ok(Math.abs(r.settlingS! - -Math.log(0.05) * tau) < 0.003);
  const noCap = solution('prepa');
  noCap.components.pop();
  assert.equal(evaluateCircuit(noCap).diagnostic, 'filter');
  const large = solution('prepa');
  large.components[2] = { kind: 'capacitor', a: 2, b: 1, value: 470 };
  assert.equal(evaluateCircuit(large).diagnostic, 'settling');
});
test('ideal wires merge nodes; direct shorts and floating islands do not fabricate measurements', () => {
  const base = solution('bac');
  const short = evaluateCircuit({
    ...base,
    components: [...base.components, { kind: 'wire', a: 0, b: 3 }, { kind: 'wire', a: 3, b: 1 }],
  });
  assert.equal(short.diagnostic, 'short');
  assert.equal(short.cases[0].sourceCurrentA, null);
  assert.deepEqual(short.trace, []);
  const floating = evaluateCircuit({
    ...base,
    components: [...base.components, { kind: 'capacitor', a: 3, b: 1, value: 10 }],
  });
  assert.equal(floating.diagnostic, 'floating');
  assert.equal(floating.cases[0].outputV, null);
  const wired = evaluateCircuit({
    ...base,
    components: [
      { kind: 'wire', a: 0, b: 3 },
      { kind: 'resistor', a: 3, b: 2, value: 1000 },
      base.components[1],
    ],
  });
  assert.equal(wired.success, true);
  assert.equal(wired.cases[0].outputV, evaluateCircuit(base).cases[0].outputV);
});
test('current, heating, output voltage and budget have distinct diagnostics', () => {
  const base = solution('bac');
  const current = evaluateCircuit({
    ...base,
    components: [{ kind: 'resistor', a: 0, b: 1, value: 100 }],
  });
  assert.equal(current.diagnostic, 'current');
  const thermal = evaluateCircuit({
    ...base,
    components: [...base.components, { kind: 'resistor', a: 0, b: 1, value: 470 }],
  });
  assert.equal(thermal.diagnostic, 'thermal');
  assert.equal(evaluateCircuit(starterCircuit('bac')).diagnostic, 'voltage');
  assert.equal(
    evaluateCircuit({
      ...base,
      components: [...base.components, { kind: 'capacitor', a: 2, b: 1, value: 1000 }],
    }).diagnostic,
    'budget',
  );
});
test('bounded circuit schemas reject unsupported devices and forged constants are stripped', () => {
  const s = solution('bac');
  for (const p of [
    { kind: 'resistor', a: 0, b: 0, value: 1000 },
    { kind: 'resistor', a: 0, b: 2, value: 0 },
    { kind: 'wire', a: 0, b: 4 },
    { kind: 'eval', a: 0, b: 2 },
  ])
    assert.equal(CircuitSubmission.safeParse({ ...s, components: [p] }).success, false);
  assert.equal(
    CircuitSubmission.safeParse({ ...s, components: Array(13).fill(s.components[0]) }).success,
    false,
  );
  assert.deepEqual(
    CircuitSubmission.parse({ ...s, rules: { currentLimitA: 10000 }, score: 100 }),
    s,
  );
});
test('circuit drafts round trip through conversations without influencing interest ranking', () => {
  const c = newConversation();
  c.circuitDraft = solution('bac');
  c.attempts = [
    {
      missionId: 'GESI',
      difficulty: 'bac',
      answers: [],
      helpUsed: false,
      skipped: false,
      reflection: { enjoyment: 4, curiosity: 5, repeat: 3 },
      circuit: c.circuitDraft,
    },
  ];
  const report = rankInterests(c.attempts, 'fr'),
    restored = Conversation.parse(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(restored.circuitDraft, c.circuitDraft);
  restored.attempts[0].circuit = starterCircuit('bac');
  assert.deepEqual(rankInterests(restored.attempts, 'fr'), report);
});
