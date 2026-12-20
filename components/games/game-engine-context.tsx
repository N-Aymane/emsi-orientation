'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameResult, GameSubmission } from '@/lib/games/logicflow';
export function useSimulation<Submission, Result>(
  endpoint: string,
  initialFrame?: (result: Result) => number,
) {
  const [result, setResult] = useState<Result | null>(null),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    [frame, setFrame] = useState(0);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const reset = () => {
    request.current?.abort();
    request.current = null;
    setResult(null);
    setBusy(false);
    setFailed(false);
    setFrame(0);
  };
  async function run(submission: Submission) {
    reset();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submission),
        signal: controller.signal,
      });
      if (!response.ok) throw Error('Evaluation failed');
      const value: Result = await response.json();
      if (request.current !== controller) return;
      setResult(value);
      setFrame(initialFrame?.(value) ?? 0);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (request.current === controller) setBusy(false);
    }
  }
  return { result, busy, failed, frame, setFrame, reset, run };
}
const EngineContext = createContext<ReturnType<
  typeof useSimulation<GameSubmission, GameResult>
> | null>(null);
export function UnifiedGameEngineProvider({ children }: { children: ReactNode }) {
  return (
    <EngineContext.Provider
      value={useSimulation<GameSubmission, GameResult>(
        '/api/games/evaluate',
        (r) => r.frames.length - 1,
      )}
    >
      {children}
    </EngineContext.Provider>
  );
}
export function useGameEngine() {
  const engine = useContext(EngineContext);
  if (!engine) throw Error('Missing game engine');
  return engine;
}
