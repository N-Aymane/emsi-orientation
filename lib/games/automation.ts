import { z } from 'zod';
const Route = z.enum(['left', 'right', 'hold']);
export const AutomationSubmission = z.object({
  engine: z.literal('automation-v1'),
  difficulty: z.enum(['bac', 'prepa']),
  metalRoute: Route,
  otherRoute: Route,
  debounceScans: z.number().int().min(0).max(6),
  pulseScans: z.number().int().min(1).max(8),
  gate: z.enum(['hold', 'free']),
  interlock: z.boolean(),
  emergencyPriority: z.boolean(),
  restart: z.enum(['manual', 'automatic']),
  recovery: z.enum(['home', 'resume']),
});
export type AutomationSubmission = z.infer<typeof AutomationSubmission>;
export function automationRules(difficulty: 'bac' | 'prepa') {
  return {
    batch: difficulty === 'bac' ? 24 : 36,
    scanMS: 100,
    maxScans: 2000,
    recommendedDebounce: difficulty === 'bac' ? 3 : 4,
    requiredPulse: difficulty === 'bac' ? 2 : 3,
    robustPulse: difficulty === 'bac' ? 3 : 4,
    retractScans: 2,
  };
}
export function starterAutomation(difficulty: 'bac' | 'prepa'): AutomationSubmission {
  return {
    engine: 'automation-v1',
    difficulty,
    metalRoute: 'right',
    otherRoute: 'left',
    debounceScans: 0,
    pulseScans: difficulty === 'bac' ? 2 : 3,
    gate: 'hold',
    interlock: false,
    emergencyPriority: true,
    restart: 'manual',
    recovery: 'home',
  };
}
type Phase = 'idle' | 'qualifying' | 'pushing' | 'retracting' | 'homing';
export type AutomationFrame = {
  scan: number;
  timeS: number;
  state: Phase | 'stopped' | 'ready';
  parcel: number | null;
  metal: boolean | null;
  other: boolean | null;
  presence: boolean;
  emergency: boolean;
  reset: boolean;
  start: boolean;
  latched: boolean;
  left: boolean;
  right: boolean;
  belt: boolean;
  home: boolean;
  pending: number;
  processed: number;
  correct: number;
  rejected: number;
  stableScans: number;
};
export function simulateAutomation(input: AutomationSubmission, variant = 0) {
  const rules = automationRules(input.difficulty),
    frames: AutomationFrame[] = [],
    events: { scan: number; code: string; parcel: number | null }[] = [];
  const log = (scan: number, code: string) => {
    if (events.length < 160) events.push({ scan, code, parcel: cell?.id ?? null });
  };
  let cell: { id: number; age: number; metal: boolean; completed: boolean } | null = null;
  let phase: Phase = 'idle',
    remaining = 0,
    stable = 0,
    route: 'left' | 'right' | 'both' | null = null;
  let arrived = 0,
    released = 0,
    processed = 0,
    correct = 0,
    rejected = 0,
    scans = 0;
  let collisions = 0,
    wrongSorts = 0,
    shortStrokes = 0,
    unsafeScans = 0,
    unexpectedRestarts = 0,
    recoveryFaults = 0,
    overlaps = 0,
    prevented = 0,
    actuatorScans = 0,
    stopAt = -1;
  let latched = false,
    acknowledged = false,
    interrupted = false;
  const conflictsSeen = new Set<number>();
  const gap = variant === 1 ? 3 : input.difficulty === 'bac' ? 10 : 12;
  const requiredPulse = rules.requiredPulse + (variant === 3 ? 1 : 0);
  const initial: AutomationFrame = {
    scan: 0,
    timeS: 0,
    state: 'idle',
    parcel: null,
    metal: null,
    other: null,
    presence: false,
    emergency: false,
    reset: false,
    start: false,
    latched: false,
    left: false,
    right: false,
    belt: false,
    home: false,
    pending: 0,
    processed: 0,
    correct: 0,
    rejected: 0,
    stableScans: 0,
  };
  frames.push(initial);
  while ((processed < rules.batch || cell !== null || phase !== 'idle') && scans < rules.maxScans) {
    const t = scans;
    if (variant === 2 && stopAt < 0 && t > 15 && phase === 'pushing') {
      stopAt = t;
      log(t, 'emergency_pressed');
    }
    const emergency = stopAt >= 0 && t >= stopAt && t < stopAt + 6;
    const reset = stopAt >= 0 && (t === stopAt + 2 || t === stopAt + 9),
      start = stopAt >= 0 && t === stopAt + 13;
    if (stopAt >= 0 && t === stopAt + 6) log(t, 'emergency_released');
    if (emergency && input.emergencyPriority && !latched) {
      latched = true;
      acknowledged = false;
      interrupted = phase === 'pushing' || phase === 'retracting';
      log(t, 'outputs_stopped');
    }
    if (latched && reset) {
      if (emergency) log(t, 'reset_ignored');
      else {
        acknowledged = true;
        log(t, 'reset_accepted');
      }
    }
    if (latched && !emergency && (input.restart === 'automatic' || (acknowledged && start))) {
      if (input.restart === 'automatic') {
        unexpectedRestarts++;
        log(t, 'unexpected_restart');
      } else log(t, 'start_accepted');
      latched = false;
      if (interrupted && input.recovery === 'home') {
        phase = 'homing';
        remaining = rules.retractScans;
        stable = 0;
        if (cell) cell.age = 0;
        log(t, 'homing');
      } else if (interrupted) {
        recoveryFaults++;
        log(t, 'position_unconfirmed');
      }
      acknowledged = false;
    }
    while (arrived < rules.batch && t >= arrived * gap) arrived++;
    if (!latched) {
      while (released < arrived && (!cell || input.gate === 'free')) {
        const id = released++;
        if (cell) {
          collisions++;
          rejected++;
          processed++;
          log(t, 'infeed_collision');
        } else {
          cell = { id, age: 0, metal: id % 3 !== 1, completed: false };
          phase = 'qualifying';
          stable = 0;
          route = null;
          log(t, 'parcel_admitted');
        }
      }
    }
    let presence = Boolean(cell),
      metal: boolean | null = cell ? cell.metal : null;
    const noisy = variant === 1 || variant === 3;
    if (cell && phase === 'qualifying' && noisy) {
      // Initial false classification lasts long enough to expose insufficient filtering.
      const badRun = input.difficulty === 'bac' ? 2 : 3;
      if (cell.age < badRun) metal = !cell.metal;
      if (cell.age === badRun) presence = false;
    }
    let other = metal === null ? null : !metal;
    let left = false,
      right = false,
      home = false;
    if (!latched && cell) {
      if (phase === 'qualifying') {
        stable = presence ? stable + 1 : 0;
        if (presence && stable >= Math.max(1, input.debounceScans)) {
          const conflict = variant === 3 && cell.id % 4 === 0 && !conflictsSeen.has(cell.id);
          if (conflict) {
            conflictsSeen.add(cell.id);
            metal = true;
            other = true;
            log(t, 'sensor_conflict');
          }
          const requests = conflict
            ? [input.metalRoute, input.otherRoute]
            : [metal ? input.metalRoute : input.otherRoute];
          const wantLeft = requests.includes('left'),
            wantRight = requests.includes('right');
          if (wantLeft && wantRight && input.interlock) {
            prevented++;
            log(t, 'interlock_blocked');
          } else if (wantLeft || wantRight) {
            route = wantLeft && wantRight ? 'both' : wantLeft ? 'left' : 'right';
            if (route === 'both') {
              overlaps++;
              log(t, 'opposed_commands');
            }
            phase = 'pushing';
            remaining = input.pulseScans;
            log(t, 'push_started');
          }
        }
      }
      left = phase === 'pushing' && (route === 'left' || route === 'both');
      right = phase === 'pushing' && (route === 'right' || route === 'both');
      home = phase === 'retracting' || phase === 'homing';
    }
    const belt = !latched && (input.gate === 'free' || cell === null);
    if (emergency && (left || right || home || belt)) {
      unsafeScans++;
      log(t, 'motion_during_stop');
    }
    if (left || right || home) actuatorScans++;
    scans++;
    const frame: AutomationFrame = {
      scan: scans,
      timeS: scans / 10,
      state: latched ? (acknowledged ? 'ready' : 'stopped') : phase,
      parcel: cell?.id ?? null,
      metal,
      other,
      presence,
      emergency,
      reset,
      start,
      latched,
      left,
      right,
      belt,
      home,
      pending: arrived - released,
      processed,
      correct,
      rejected,
      stableScans: stable,
    };
    const special = emergency || reset || start || frames.at(-1)?.state !== frame.state;
    if ((scans % 5 === 0 || special) && frames.length < 420) frames.push(frame);
    if (!latched && cell) {
      cell.age++;
      if (phase === 'pushing' && --remaining === 0) {
        processed++;
        cell.completed = true;
        if (input.pulseScans < requiredPulse) {
          shortStrokes++;
          rejected++;
          log(t, 'stroke_incomplete');
        } else if (route === (cell.metal ? 'left' : 'right')) correct++;
        else {
          wrongSorts++;
          rejected++;
          log(t, 'wrong_bin');
        }
        phase = 'retracting';
        remaining = rules.retractScans;
      } else if ((phase === 'retracting' || phase === 'homing') && --remaining === 0) {
        if (phase === 'homing' && !cell.completed) {
          phase = 'qualifying';
          stable = 0;
          cell.age = 0;
          route = null;
        } else {
          phase = 'idle';
          cell = null;
          route = null;
          stable = 0;
        }
      }
    }
  }
  const completed = processed === rules.batch && cell === null;
  const diagnostic = unsafeScans
    ? 'emergency'
    : unexpectedRestarts
      ? 'restart'
      : recoveryFaults
        ? 'recovery'
        : overlaps
          ? 'interlock'
          : collisions
            ? 'collision'
            : shortStrokes
              ? 'stroke'
              : !completed
                ? 'deadlock'
                : wrongSorts
                  ? 'routing'
                  : 'complete';
  const last = frames.at(-1)!;
  frames.push({
    ...last,
    scan: scans,
    timeS: scans / 10,
    state: latched ? (acknowledged ? 'ready' : 'stopped') : phase,
    parcel: cell?.id ?? null,
    presence: cell ? last.presence : false,
    metal: cell ? last.metal : null,
    other: cell ? last.other : null,
    latched,
    processed,
    correct,
    rejected,
    stableScans: stable,
    pending: arrived - released,
    left: completed ? false : last.left,
    right: completed ? false : last.right,
    home: completed ? false : last.home,
    belt: completed ? false : last.belt,
  });
  return {
    variant,
    success: diagnostic === 'complete' && correct === rules.batch,
    diagnostic,
    completed,
    scans,
    processed,
    correct,
    rejected,
    collisions,
    wrongSorts,
    shortStrokes,
    unsafeScans,
    unexpectedRestarts,
    recoveryFaults,
    overlaps,
    prevented,
    actuatorScans,
    stopAt,
    events,
    frames,
  };
}
export function evaluateAutomation(raw: AutomationSubmission) {
  const input = AutomationSubmission.parse(raw),
    rules = automationRules(input.difficulty);
  const cases = [0, 1, 2, 3].map((variant) => simulateAutomation(input, variant));
  const accuracy = cases[0].success ? 100 : 0;
  const economy = cases[0].success
    ? Math.round(
        Math.min(
          1,
          (rules.batch * (rules.robustPulse + rules.retractScans)) /
            Math.max(1, cases[0].actuatorScans),
        ) * 100,
      )
    : 0;
  const resilience = (cases.slice(1).filter((c) => c.success).length / 3) * 100;
  return {
    engine: 'automation-v1' as const,
    rules,
    success: cases.every((c) => c.success),
    diagnostic: cases.find((c) => !c.success)?.diagnostic ?? 'complete',
    cases,
    telemetry: {
      accuracy,
      economy,
      resilience: Math.round(resilience),
      velocity: null,
      score: Math.round((accuracy * 40 + economy * 30 + resilience * 20) / 90),
    },
  };
}
export type AutomationResult = ReturnType<typeof evaluateAutomation>;
