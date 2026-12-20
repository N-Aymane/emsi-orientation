import { z } from 'zod';
export const stationIds = ['cut', 'assembly', 'quality'] as const;
export type StationId = (typeof stationIds)[number];
export const FactorySubmission = z.object({
  engine: z.literal('factory-v1'),
  difficulty: z.enum(['bac', 'prepa']),
  order: z
    .array(z.enum(stationIds))
    .length(3)
    .refine((v) => new Set(v).size === 3, 'Each station must appear exactly once'),
  workers: z.object({
    cut: z.number().int().min(1).max(4),
    assembly: z.number().int().min(1).max(4),
    quality: z.number().int().min(1).max(4),
  }),
  buffers: z.tuple([z.number().int().min(1).max(20), z.number().int().min(1).max(20)]),
  inspection: z.enum(['all', 'sample']),
});
export type FactorySubmission = z.infer<typeof FactorySubmission>;
export function factoryRules(difficulty: 'bac' | 'prepa') {
  return {
    batch: 1000,
    workers: difficulty === 'bac' ? 6 : 7,
    budget: difficulty === 'bac' ? 90 : 102,
    targetPPM: difficulty === 'bac' ? 9 : 13,
    maxWIP: 18,
    minUtilization: 0.82,
    maxEscapeRate: 0.0005,
    maxTicks: 30000,
  };
}
export function starterFactory(difficulty: 'bac' | 'prepa'): FactorySubmission {
  return {
    engine: 'factory-v1',
    difficulty,
    order: [...stationIds],
    workers: { cut: 2, assembly: 2, quality: 2 },
    buffers: [2, 2],
    inspection: 'all',
  };
}
type Job = { id: number; remaining: number };
export type FactoryFrame = {
  tick: number;
  produced: number;
  rejected: number;
  escaped: number;
  wip: number;
  queues: number[];
  active: number[];
  blocked: number[];
};
function defective(id: number, seed: number) {
  let value = (id + 1) ^ seed;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) % 50 === 0;
}
export function simulateFactory(input: FactorySubmission, variant = 0) {
  const rules = factoryRules(input.difficulty),
    queues: number[][] = [[], []];
  const machines: (Job | null)[][] = input.order.map((id) =>
    Array<Job | null>(input.workers[id]).fill(null),
  );
  const working = [0, 0, 0],
    blocked = [0, 0, 0],
    starved = [0, 0, 0];
  const frames: FactoryFrame[] = [];
  let released = 0,
    produced = 0,
    rejected = 0,
    escaped = 0,
    tick = 0,
    peakWIP = 0,
    wipSum = 0;
  const cycles: Record<StationId, number> = { cut: 6, assembly: 12, quality: 6 };
  const capture = () =>
    frames.push({
      tick,
      produced,
      rejected,
      escaped,
      wip: released - produced - rejected,
      queues: queues.map((q) => q.length),
      active: machines.map((m) => m.filter(Boolean).length),
      blocked: machines.map((m) => m.filter((j) => j?.remaining === 0).length),
    });
  capture();
  if (input.order.join(',') !== stationIds.join(','))
    return {
      completed: false,
      routingValid: false,
      tick,
      produced,
      rejected,
      escaped,
      released,
      peakWIP,
      averageWIP: 0,
      ppm: 0,
      escapeRate: 0,
      stations: input.order.map((id) => ({ id, utilization: 0, blocked: 0, starved: 0 })),
      frames,
    };
  while (produced + rejected < rules.batch && tick < rules.maxTicks) {
    // Release completions downstream-first; a full buffer blocks the machine,
    // retaining its completed item. No part is dropped or duplicated.
    for (let stage = 2; stage >= 0; stage--) {
      for (let m = 0; m < machines[stage].length; m++) {
        const job = machines[stage][m];
        if (!job || job.remaining !== 0) continue;
        if (stage === 2) {
          const bad = defective(job.id, 17 + variant),
            inspected = input.inspection === 'all' || job.id % 5 === 0;
          if (bad && inspected) rejected++;
          else {
            produced++;
            if (bad) escaped++;
          }
          machines[stage][m] = null;
        } else if (queues[stage].length < input.buffers[stage]) {
          queues[stage].push(job.id);
          machines[stage][m] = null;
        }
      }
    }
    if (produced + rejected === rules.batch) break;
    for (let stage = 2; stage >= 0; stage--) {
      const id = input.order[stage],
        offline = variant === 1 && id === 'assembly' && tick >= 1200 && tick < 1320;
      for (let m = 0; m < machines[stage].length; m++) {
        if (!machines[stage][m] && !offline) {
          let part: number | undefined;
          if (stage === 0 && released < rules.batch) part = released++;
          else if (stage > 0) part = queues[stage - 1].shift();
          if (part !== undefined) {
            const noisy = variant === 2 && (part + stage) % 5 === 0 ? 2 : 0;
            const qualityTime =
              id === 'quality' && input.inspection === 'sample' && part % 5 !== 0 ? 1 : cycles[id];
            machines[stage][m] = { id: part, remaining: qualityTime + noisy };
          }
        }
        const job = machines[stage][m];
        if (job && job.remaining > 0 && !offline) {
          job.remaining--;
          working[stage]++;
        } else if (job?.remaining === 0) blocked[stage]++;
        else if (!job && !offline) starved[stage]++;
      }
    }
    tick++;
    const wip = released - produced - rejected;
    peakWIP = Math.max(peakWIP, wip);
    wipSum += wip;
    if (tick % 120 === 0) capture();
  }
  capture();
  return {
    completed: produced + rejected === rules.batch,
    routingValid: true,
    tick,
    produced,
    rejected,
    escaped,
    released,
    peakWIP,
    averageWIP: wipSum / Math.max(1, tick),
    ppm: (produced * 60) / Math.max(1, tick),
    escapeRate: escaped / Math.max(1, produced),
    stations: input.order.map((id, i) => ({
      id,
      utilization: working[i] / Math.max(1, tick * input.workers[id]),
      blocked: blocked[i] / Math.max(1, tick * input.workers[id]),
      starved: starved[i] / Math.max(1, tick * input.workers[id]),
    })),
    frames,
  };
}
export function evaluateFactory(raw: FactorySubmission) {
  const input = FactorySubmission.parse(raw),
    rules = factoryRules(input.difficulty);
  const team = Object.values(input.workers).reduce((sum, n) => sum + n, 0),
    cost = team * 12 + input.buffers[0] + input.buffers[1];
  const cases = [0, 1, 2, 3].map((variant) => {
    // Case 3 has a different defect pattern and tighter floor allowance.
    const r = simulateFactory(input, variant);
    const wipLimit = variant === 3 ? rules.maxWIP - 2 : rules.maxWIP;
    const utilization =
      r.stations.reduce((sum, s) => sum + s.utilization * input.workers[s.id], 0) / team;
    const diagnostic =
      team > rules.workers
        ? 'team'
        : cost > rules.budget
          ? 'budget'
          : !r.routingValid
            ? 'routing'
            : !r.completed
              ? 'timeout'
              : r.escapeRate > rules.maxEscapeRate
                ? 'quality'
                : r.peakWIP > wipLimit
                  ? 'wip'
                  : r.ppm < rules.targetPPM
                    ? 'throughput'
                    : utilization < rules.minUtilization
                      ? 'utilization'
                      : 'complete';
    return { variant, ...r, utilization, wipLimit, diagnostic, success: diagnostic === 'complete' };
  });
  const primary = cases[0],
    accuracy = primary.success ? 100 : 0;
  const economy = primary.success ? Math.round(Math.max(0, 1 - cost / rules.budget) * 100) : 0;
  const resilience = (cases.slice(1).filter((c) => c.success).length / 3) * 100;
  const bottleneck =
    [...primary.stations].sort((a, b) => b.utilization - a.utilization)[0]?.id ?? 'assembly';
  return {
    engine: 'factory-v1' as const,
    success: cases.every((c) => c.success),
    diagnostic: cases.find((c) => !c.success)?.diagnostic ?? 'complete',
    cost,
    team,
    rules,
    bottleneck,
    cases: cases.map(({ frames: _frames, ...c }) => c),
    frames: primary.frames,
    telemetry: {
      accuracy,
      economy,
      resilience: Math.round(resilience),
      velocity: null,
      score: Math.round((accuracy * 40 + economy * 30 + resilience * 20) / 90),
    },
  };
}
export type FactoryResult = ReturnType<typeof evaluateFactory>;
