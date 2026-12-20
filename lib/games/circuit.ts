import { z } from 'zod';
import { solveLinear } from './linear';
const endpoints = { a: z.number().int().min(0).max(3), b: z.number().int().min(0).max(3) };
const Component = z
  .discriminatedUnion('kind', [
    z.object({
      ...endpoints,
      kind: z.literal('resistor'),
      value: z.union([
        z.literal(100),
        z.literal(220),
        z.literal(470),
        z.literal(1000),
        z.literal(2200),
        z.literal(4700),
        z.literal(10000),
      ]),
    }),
    z.object({
      ...endpoints,
      kind: z.literal('capacitor'),
      value: z.union([
        z.literal(1),
        z.literal(10),
        z.literal(100),
        z.literal(470),
        z.literal(1000),
      ]),
    }),
    z.object({ ...endpoints, kind: z.literal('wire') }),
  ])
  .refine((v) => v.a !== v.b, 'Connect two different nodes');
export const CircuitSubmission = z.object({
  engine: z.literal('circuit-v1'),
  difficulty: z.enum(['bac', 'prepa']),
  components: z.array(Component).max(12),
});
export type CircuitSubmission = z.infer<typeof CircuitSubmission>;
export type CircuitComponent = CircuitSubmission['components'][number];
// Nodes: 0 supply, 1 ground, 2 output, 3 auxiliary. All source/load rules are server-owned.
export const circuitRules = {
  minV: 5,
  maxV: 7,
  currentLimitA: 0.05,
  resistorLimitW: 0.25,
  rippleHz: 10,
  maxRippleRatio: 0.4,
  maxSettlingS: 0.4,
  dt: 0.001,
  durationS: 1.5,
};
export function circuitCost(input: CircuitSubmission) {
  return input.components.reduce(
    (sum, p) =>
      sum +
      (p.kind === 'wire'
        ? 1
        : p.kind === 'resistor'
          ? 2
          : { 1: 2, 10: 3, 100: 5, 470: 9, 1000: 12 }[p.value]),
    0,
  );
}
export function starterCircuit(difficulty: 'bac' | 'prepa'): CircuitSubmission {
  return {
    engine: 'circuit-v1',
    difficulty,
    components: [{ kind: 'resistor', a: 0, b: 2, value: 1000 }],
  };
}
export type CircuitFrame = { timeS: number; outputV: number };
function analyze(input: CircuitSubmission, sourceV: number, loadOhms: number) {
  const parent = [0, 1, 2, 3];
  function root(n: number): number {
    return parent[n] === n ? n : root(parent[n]);
  }
  input.components
    .filter((p) => p.kind === 'wire')
    .forEach((p) => {
      parent[root(p.b)] = root(p.a);
    });
  const source = root(0),
    ground = root(1),
    output = root(2);
  const empty = {
    outputV: null,
    sourceCurrentA: null,
    inputPowerW: null,
    maxResistorW: null,
    rippleRatio: null,
    settlingS: null,
    voltages: [] as number[],
    parts: [] as { index: number; currentA: number; powerW: number }[],
    trace: [] as CircuitFrame[],
  };
  if (source === ground) return { ...empty, diagnostic: 'short' };
  const roots = [
    ...new Set([
      source,
      ground,
      output,
      ...input.components.flatMap((p) => [root(p.a), root(p.b)]),
    ]),
  ];
  const unknown = roots.filter((n) => n !== source && n !== ground),
    count = unknown.length;
  const G = Array.from({ length: 4 }, () => Array<number>(4).fill(0)),
    C = Array.from({ length: 4 }, () => Array<number>(4).fill(0));
  function stamp(matrix: number[][], a: number, b: number, amount: number) {
    matrix[a][a] += amount;
    matrix[b][b] += amount;
    matrix[a][b] -= amount;
    matrix[b][a] -= amount;
  }
  stamp(G, output, ground, 1 / loadOhms);
  input.components.forEach((p) => {
    if (p.kind === 'resistor') stamp(G, root(p.a), root(p.b), 1 / p.value);
    if (p.kind === 'capacitor') stamp(C, root(p.a), root(p.b), p.value * 1e-6);
  });
  const reducedG = unknown.map((i) => unknown.map((j) => G[i][j]));
  const dc = solveLinear(
    reducedG,
    unknown.map((i) => -G[i][source] * sourceV),
  );
  if (!dc) return { ...empty, diagnostic: 'floating' };
  const voltage = Array<number>(4).fill(0);
  voltage[source] = sourceV;
  unknown.forEach((n, i) => {
    voltage[n] = dc[i];
  });
  const outputV = voltage[output];
  const sourceCurrentA = G[source].reduce((sum, g, j) => sum + g * voltage[j], 0);
  const parts = input.components.flatMap((p, index) =>
    p.kind !== 'resistor'
      ? []
      : [
          {
            index,
            currentA: (voltage[root(p.a)] - voltage[root(p.b)]) / p.value,
            powerW: (voltage[root(p.a)] - voltage[root(p.b)]) ** 2 / p.value,
          },
        ],
  );
  const maxResistorW = Math.max(0, ...parts.map((p) => p.powerW));
  // Complex admittance at 10 Hz, expanded into a bounded real block matrix.
  const omega = 2 * Math.PI * circuitRules.rippleHz;
  const acMatrix = Array.from({ length: 2 * count }, () => Array<number>(2 * count).fill(0));
  unknown.forEach((a, i) =>
    unknown.forEach((b, j) => {
      acMatrix[i][j] = G[a][b];
      acMatrix[i][j + count] = -omega * C[a][b];
      acMatrix[i + count][j] = omega * C[a][b];
      acMatrix[i + count][j + count] = G[a][b];
    }),
  );
  const ac = solveLinear(acMatrix, [
    ...unknown.map((n) => -G[n][source]),
    ...unknown.map((n) => -omega * C[n][source]),
  ]);
  const outIndex = unknown.indexOf(output);
  const gain =
    output === source
      ? 1
      : output === ground
        ? 0
        : ac
          ? Math.hypot(ac[outIndex], ac[outIndex + count])
          : null;
  const rippleRatio =
    gain !== null && Math.abs(outputV) > 1e-12 ? gain / Math.abs(outputV / sourceV) : null;
  // Backward Euler for an ideal source step from 0 V to sourceV, zero capacitor charge.
  const dt = circuitRules.dt,
    transientMatrix = unknown.map((i) => unknown.map((j) => G[i][j] + C[i][j] / dt));
  let previous = Array<number>(count).fill(0),
    lastOutside = 0,
    failed = false;
  const trace: CircuitFrame[] = [{ timeS: 0, outputV: 0 }];
  for (let tick = 1; tick <= circuitRules.durationS / dt; tick++) {
    const rhs = unknown.map(
      (n) =>
        -G[n][source] * sourceV -
        (tick === 1 ? (C[n][source] * sourceV) / dt : 0) +
        unknown.reduce((sum, m, j) => sum + (C[n][m] * previous[j]) / dt, 0),
    );
    const next = solveLinear(transientMatrix, rhs);
    if (!next) {
      failed = true;
      break;
    }
    previous = next;
    const value = output === source ? sourceV : output === ground ? 0 : next[outIndex];
    if (Math.abs(value - outputV) > Math.max(1e-9, Math.abs(outputV) * 0.05)) lastOutside = tick;
    if (tick % 10 === 0) trace.push({ timeS: tick * dt, outputV: value });
  }
  const settlingS =
    failed || lastOutside >= circuitRules.durationS / dt ? null : (lastOutside + 1) * dt;
  const diagnostic =
    sourceCurrentA > circuitRules.currentLimitA
      ? 'current'
      : maxResistorW > circuitRules.resistorLimitW
        ? 'thermal'
        : outputV < circuitRules.minV || outputV > circuitRules.maxV
          ? 'voltage'
          : input.difficulty === 'prepa' &&
              (rippleRatio === null || rippleRatio > circuitRules.maxRippleRatio)
            ? 'filter'
            : input.difficulty === 'prepa' &&
                (settlingS === null || settlingS > circuitRules.maxSettlingS)
              ? 'settling'
              : 'complete';
  return {
    diagnostic,
    outputV,
    sourceCurrentA,
    inputPowerW: sourceV * sourceCurrentA,
    maxResistorW,
    rippleRatio,
    settlingS,
    voltages: [0, 1, 2, 3].map((n) => voltage[root(n)]),
    parts,
    trace,
  };
}
export function evaluateCircuit(raw: CircuitSubmission) {
  const input = CircuitSubmission.parse(raw),
    cost = circuitCost(input),
    budget = input.difficulty === 'bac' ? 12 : 14;
  const scenarios = [
    { sourceV: 12, loadOhms: 10000 },
    { sourceV: 10.8, loadOhms: 10000 },
    { sourceV: 13.2, loadOhms: 20000 },
    { sourceV: 12, loadOhms: 4700 },
  ];
  const runs = scenarios.map((s, variant) => {
    const r = analyze(input, s.sourceV, s.loadOhms);
    const diagnostic =
      r.diagnostic === 'short' || r.diagnostic === 'floating'
        ? r.diagnostic
        : cost > budget
          ? 'budget'
          : r.diagnostic;
    return { variant, ...s, ...r, diagnostic, success: diagnostic === 'complete' };
  });
  const accuracy = runs[0].success ? 100 : 0,
    economy = runs[0].success ? Math.round(Math.max(0, 1 - cost / budget) * 100) : 0,
    resilience = (runs.slice(1).filter((r) => r.success).length / 3) * 100;
  return {
    engine: 'circuit-v1' as const,
    cost,
    budget,
    success: runs.every((r) => r.success),
    diagnostic: runs.find((r) => !r.success)?.diagnostic ?? 'complete',
    rules: circuitRules,
    cases: runs.map(({ trace: _trace, ...r }) => r),
    trace: runs[0].trace,
    telemetry: {
      accuracy,
      economy,
      resilience: Math.round(resilience),
      velocity: null,
      score: Math.round((40 * accuracy + 30 * economy + 20 * resilience) / 90),
    },
  };
}
export type CircuitResult = ReturnType<typeof evaluateCircuit>;
