import { z } from 'zod';

export type Instruction =
  | { op: 'forward' | 'left' | 'right' | 'collect' | 'merge' | 'bubble' }
  | { op: 'repeat'; count: number; body: Instruction[] }
  | { op: 'while_clear' | 'until_goal'; body: Instruction[] }
  | { op: 'if_clear' | 'if_sample'; body: Instruction[]; otherwise: Instruction[] };
const operations = [
  'forward',
  'left',
  'right',
  'collect',
  'merge',
  'bubble',
  'repeat',
  'while_clear',
  'until_goal',
  'if_clear',
  'if_sample',
];
// Bound depth and node count before traversing or interpreting an untrusted tree.
export const Program = z.unknown().transform((value, ctx): Instruction[] => {
  let count = 0;
  function valid(items: unknown, depth: number): boolean {
    if (!Array.isArray(items) || depth > 6) return false;
    return items.every((item) => {
      if (++count > 64 || !item || typeof item !== 'object') return false;
      const node = item as Record<string, unknown>;
      if (!operations.includes(node.op as string)) return false;
      if (
        node.op === 'repeat' &&
        (!Number.isInteger(node.count) || Number(node.count) < 0 || Number(node.count) > 12)
      )
        return false;
      if (
        ['repeat', 'while_clear', 'until_goal', 'if_clear', 'if_sample'].includes(
          node.op as string,
        ) &&
        !valid(node.body, depth + 1)
      )
        return false;
      return (
        !['if_clear', 'if_sample'].includes(node.op as string) || valid(node.otherwise, depth + 1)
      );
    });
  }
  if (!valid(value, 0)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Invalid program: maximum 64 blocks and 6 nesting levels.',
    });
    return z.NEVER;
  }
  // Strip unknown fields rather than retaining client-provided metadata.
  function clean(items: Instruction[]): Instruction[] {
    return items.map((n) => {
      if (n.op === 'repeat') return { op: n.op, count: n.count, body: clean(n.body) };
      if (n.op === 'if_clear' || n.op === 'if_sample')
        return { op: n.op, body: clean(n.body), otherwise: clean(n.otherwise) };
      if (n.op === 'while_clear' || n.op === 'until_goal') return { op: n.op, body: clean(n.body) };
      return { op: n.op };
    });
  }
  return clean(value as Instruction[]);
});
export const GameSubmission = z.object({
  engine: z.literal('logicflow-v1'),
  difficulty: z.enum(['bac', 'prepa']),
  seed: z.number().int().min(0).max(999999),
  program: Program,
});
export type GameSubmission = z.infer<typeof GameSubmission>;
export type Frame = {
  x: number;
  y: number;
  direction: number;
  tick: number;
  registry: number[];
  action: string;
};
export function level(seed: number, variant = 0) {
  const corner = 4 + ((seed + variant) % 2),
    goalY = 1 + (variant % 2);
  const cells = Array.from({ length: 64 }, (_, i) => {
    const x = i % 8,
      y = Math.floor(i / 8);
    return (y === 6 && x >= 1 && x <= corner) || (x === corner && y >= goalY && y <= 6);
  });
  return {
    width: 8,
    cells,
    start: { x: 1, y: 6 },
    goal: { x: corner, y: goalY },
    samples:
      variant === 3
        ? []
        : [
            { x: 2, y: 6, values: variant === 0 ? [8] : [8, 8, 7] },
            { x: corner, y: 6, values: variant === 0 ? [2] : [6, 5, 4] },
            { x: corner, y: goalY + 1, values: variant === 0 ? [5] : [3, 2] },
          ],
    limits: { steps: 400, memory: 16, blocks: 64 },
  };
}
export function simulate(input: GameSubmission, variant = 0) {
  const map = level(input.seed, variant);
  let x = 1,
    y = 6,
    direction = 0,
    tick = 0,
    comparisons = 0,
    peakMemory = 0;
  let registry: number[] = [],
    fault = '';
  const collected = new Set<number>(),
    frames: Frame[] = [];
  const snapshot = (action: string) => {
    frames.push({ x, y, direction, tick, registry: [...registry], action });
  };
  snapshot('start');
  const goal = () => x === map.goal.x && y === map.goal.y;
  const sample = () => map.samples.findIndex((s, i) => s.x === x && s.y === y && !collected.has(i));
  const next = () => ({ x: x + [1, 0, -1, 0][direction], y: y + [0, 1, 0, -1][direction] });
  const clear = () => {
    const n = next();
    return n.x >= 0 && n.x < 8 && n.y >= 0 && n.y < 8 && map.cells[n.y * 8 + n.x];
  };
  function step() {
    if (++tick > map.limits.steps) throw Error('step-limit');
  }
  function merge(values: number[]): number[] {
    if (values.length < 2) return values;
    const mid = Math.floor(values.length / 2),
      a = merge(values.slice(0, mid)),
      b = merge(values.slice(mid));
    const out: number[] = [];
    let i = 0,
      j = 0;
    while (i < a.length && j < b.length) {
      comparisons++;
      step();
      out.push(a[i] <= b[j] ? a[i++] : b[j++]);
    }
    return [...out, ...a.slice(i), ...b.slice(j)];
  }
  function run(nodes: Instruction[]) {
    for (const n of nodes) {
      step();
      switch (n.op) {
        case 'repeat':
          for (let i = 0; i < n.count; i++) {
            step();
            run(n.body);
          }
          break;
        case 'while_clear':
          while (clear()) {
            step();
            run(n.body);
          }
          break;
        case 'until_goal':
          while (!goal()) {
            step();
            run(n.body);
          }
          break;
        case 'if_clear':
          run(clear() ? n.body : n.otherwise);
          break;
        case 'if_sample':
          run(sample() >= 0 ? n.body : n.otherwise);
          break;
        case 'forward':
          if (!clear()) throw Error('collision');
          {
            const p = next();
            x = p.x;
            y = p.y;
          }
          break;
        case 'left':
          direction = (direction + 3) % 4;
          break;
        case 'right':
          direction = (direction + 1) % 4;
          break;
        case 'collect': {
          const i = sample();
          if (i >= 0) {
            registry.push(...map.samples[i].values);
            collected.add(i);
          }
          break;
        }
        case 'merge':
          peakMemory = Math.max(peakMemory, registry.length * 2);
          registry = merge(registry);
          break;
        case 'bubble':
          for (let i = 0; i < registry.length; i++)
            for (let j = 0; j < registry.length - i - 1; j++) {
              comparisons++;
              step();
              if (registry[j] > registry[j + 1])
                [registry[j], registry[j + 1]] = [registry[j + 1], registry[j]];
            }
          break;
      }
      peakMemory = Math.max(peakMemory, registry.length);
      if (peakMemory > map.limits.memory) throw Error('memory-limit');
      snapshot(n.op);
    }
  }
  try {
    run(input.program);
  } catch (error) {
    fault = (error as Error).message;
    snapshot(fault);
  }
  if (!fault && !goal()) fault = 'not-at-goal';
  if (!fault && input.difficulty === 'prepa') {
    if (collected.size !== map.samples.length) fault = 'missing-data';
    else if (registry.some((v, i) => i > 0 && registry[i - 1] > v)) fault = 'unsorted';
    else if (comparisons > Math.ceil(registry.length * Math.log2(Math.max(2, registry.length))))
      fault = 'sort-budget';
  }
  return {
    success: !fault,
    diagnostic: fault || 'complete',
    ticks: tick,
    comparisons,
    peakMemory,
    frames,
  };
}
export function evaluateGame(raw: GameSubmission) {
  const input = GameSubmission.parse(raw);
  const runs = [0, 1, 2, 3].map((variant) => simulate(input, variant));
  const count = (nodes: Instruction[]): number =>
    nodes.reduce(
      (sum, n) =>
        sum + 1 + ('body' in n ? count(n.body) : 0) + ('otherwise' in n ? count(n.otherwise) : 0),
      0,
    );
  const blocks = count(input.program),
    accuracy = runs[0].success ? 100 : 0;
  const economy = runs[0].success ? Math.round(Math.min(1, 8 / Math.max(8, blocks)) * 100) : 0;
  const resilience = (runs.slice(1).filter((r) => r.success).length / 3) * 100;
  return {
    engine: 'logicflow-v1' as const,
    ...runs[0],
    blocks,
    cases: runs.map(({ success, diagnostic, ticks, comparisons, peakMemory }, i) => ({
      variant: i,
      success,
      diagnostic,
      ticks,
      comparisons,
      peakMemory,
    })),
    telemetry: {
      accuracy,
      economy,
      resilience: Math.round(resilience),
      velocity: null,
      score: Math.round((accuracy * 40 + economy * 30 + resilience * 20) / 90),
    },
  };
}
export type GameResult = ReturnType<typeof evaluateGame>;
