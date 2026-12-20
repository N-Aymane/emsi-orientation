import { z } from 'zod';
import { solveLinear } from './linear';
export { solveLinear } from './linear';

const Member = z.object({
  a: z.number().int().min(0).max(6),
  b: z.number().int().min(0).max(6),
  section: z.enum(['light', 'medium', 'heavy']),
});
export const TrussSubmission = z
  .object({
    engine: z.literal('truss-v1'),
    difficulty: z.enum(['bac', 'prepa']),
    height: z.number().int().min(1).max(3),
    members: z.array(Member).max(21),
  })
  .superRefine((input, ctx) => {
    const pairs = new Set<string>();
    input.members.forEach((member, i) => {
      const pair = [member.a, member.b].sort().join(':');
      if (member.a === member.b || pairs.has(pair))
        ctx.addIssue({
          code: 'custom',
          path: ['members', i],
          message: 'Members must connect distinct nodes, without duplicate pairs.',
        });
      pairs.add(pair);
    });
  });
export type TrussSubmission = z.infer<typeof TrussSubmission>;
export const sections = {
  light: { outer: 0.04, thickness: 0.002 },
  medium: { outer: 0.06, thickness: 0.003 },
  heavy: { outer: 0.08, thickness: 0.004 },
};
export function trussNodes(height: number) {
  return [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 4, y: 0 },
    { x: 6, y: 0 },
    { x: 1, y: height },
    { x: 3, y: height },
    { x: 5, y: height },
  ];
}
export function referenceTruss(difficulty: 'bac' | 'prepa' = 'bac'): TrussSubmission {
  return {
    engine: 'truss-v1',
    difficulty,
    height: 2,
    members: [
      [0, 1],
      [1, 2],
      [2, 3],
      [4, 5],
      [5, 6],
      [0, 4],
      [4, 1],
      [1, 5],
      [5, 2],
      [2, 6],
      [6, 3],
    ].map(([a, b]) => ({ a, b, section: difficulty === 'bac' ? 'light' : 'medium' })),
  };
}
export function starterTruss(difficulty: 'bac' | 'prepa'): TrussSubmission {
  return {
    engine: 'truss-v1',
    difficulty,
    height: 2,
    members: [
      [0, 1],
      [1, 2],
      [2, 3],
    ].map(([a, b]) => ({ a, b, section: 'light' })),
  };
}
// Ideal educational steel constants; a singular stiffness matrix is rejected below.
const E = 200e9,
  yieldStress = 250e6,
  density = 7850;
export function evaluateTruss(raw: TrussSubmission) {
  const input = TrussSubmission.parse(raw),
    nodes = trussNodes(input.height);
  const properties = input.members.map((m) => {
    const a = nodes[m.a],
      b = nodes[m.b],
      length = Math.hypot(b.x - a.x, b.y - a.y);
    const { outer, thickness } = sections[m.section],
      inner = outer - 2 * thickness;
    const area = outer ** 2 - inner ** 2,
      inertia = (outer ** 4 - inner ** 4) / 12;
    return {
      ...m,
      length,
      area,
      inertia,
      mass: area * length * density,
      c: (b.x - a.x) / length,
      s: (b.y - a.y) / length,
    };
  });
  const mass = properties.reduce((sum, m) => sum + m.mass, 0),
    cost = Math.round(mass * 2 * 10) / 10;
  const budget = input.difficulty === 'bac' ? 220 : 280,
    load = input.difficulty === 'bac' ? 10000 : 20000;
  const stiffness = Array.from({ length: 14 }, () => Array<number>(14).fill(0));
  const deadLoad = Array<number>(14).fill(0);
  properties.forEach((m) => {
    const indices = [2 * m.a, 2 * m.a + 1, 2 * m.b, 2 * m.b + 1],
      t = [-m.c, -m.s, m.c, m.s];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++)
        stiffness[indices[i]][indices[j]] += ((E * m.area) / m.length) * t[i] * t[j];
    deadLoad[2 * m.a + 1] -= (m.mass * 9.81) / 2;
    deadLoad[2 * m.b + 1] -= (m.mass * 9.81) / 2;
  });
  // A is a pin (x,y restrained); D a horizontal roller (y restrained).
  const free = Array.from({ length: 14 }, (_, i) => i).filter((i) => ![0, 1, 7].includes(i));
  const reduced = free.map((i) => free.map((j) => stiffness[i][j]));
  const cases = [
    { id: 'left', node: 1, factor: 1, lateral: 0 },
    { id: 'right', node: 2, factor: 1, lateral: 0 },
    { id: 'overload', node: 1, factor: 1.4, lateral: 0 },
    { id: 'lateral', node: 2, factor: 1, lateral: 0.15 },
  ].map((scenario) => {
    const forces = [...deadLoad];
    forces[2 * scenario.node + 1] -= load * scenario.factor;
    forces[2 * scenario.node] += load * scenario.lateral;
    const solution = solveLinear(
      reduced,
      free.map((i) => forces[i]),
    );
    const displacement = Array<number>(14).fill(0);
    if (solution)
      free.forEach((index, i) => {
        displacement[index] = solution[i];
      });
    const members = properties.map((m) => {
      const extension =
        m.c * (displacement[2 * m.b] - displacement[2 * m.a]) +
        m.s * (displacement[2 * m.b + 1] - displacement[2 * m.a + 1]);
      const force = ((E * m.area) / m.length) * extension,
        stress = force / m.area;
      const critical = (Math.PI ** 2 * E * m.inertia) / m.length ** 2;
      return {
        a: m.a,
        b: m.b,
        forceKN: force / 1000,
        stressMPa: stress / 1e6,
        utilization: Math.max(Math.abs(stress) / yieldStress, force < 0 ? -force / critical : 0),
      };
    });
    const deflectionMM =
      Math.max(...nodes.map((_, i) => Math.hypot(displacement[2 * i], displacement[2 * i + 1]))) *
      1000;
    const utilization = Math.max(0, ...members.map((m) => m.utilization));
    const diagnostic = !solution
      ? 'unstable'
      : cost > budget
        ? 'budget'
        : utilization > 1
          ? 'overstress'
          : deflectionMM > 6000 / 800
            ? 'deflection'
            : 'complete';
    const reactions = [0, 1, 7].map((i) => ({
      dof: i,
      forceN: stiffness[i].reduce((sum, v, j) => sum + v * displacement[j], 0) - forces[i],
    }));
    return {
      id: scenario.id,
      loadKN: (load * scenario.factor) / 1000,
      node: scenario.node,
      success: diagnostic === 'complete',
      diagnostic,
      deflectionMM: solution ? deflectionMM : null,
      utilization: solution ? utilization : null,
      displacement: solution ? displacement : [],
      members: solution ? members : [],
      reactions: solution ? reactions : [],
    };
  });
  const primaryPass = cases.slice(0, 2).every((c) => c.success);
  const accuracy = primaryPass ? 100 : 0,
    economy = primaryPass ? Math.round(Math.max(0, 1 - cost / budget) * 100) : 0;
  const resilience = (cases.slice(2).filter((c) => c.success).length / 2) * 100;
  return {
    engine: 'truss-v1' as const,
    success: cases.every((c) => c.success),
    diagnostic: cases.find((c) => !c.success)?.diagnostic ?? 'complete',
    massKG: mass,
    cost,
    budget,
    spanM: 6,
    limitMM: 7.5,
    cases,
    telemetry: {
      accuracy,
      economy,
      resilience,
      velocity: null,
      score: Math.round((accuracy * 40 + economy * 30 + resilience * 20) / 90),
    },
  };
}
export type TrussResult = ReturnType<typeof evaluateTruss>;
