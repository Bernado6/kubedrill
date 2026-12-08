import { useCallback, useEffect, useRef, useState } from "react";

export interface Timer {
  /** Elapsed seconds (fractional while running). */
  elapsed: number;
  running: boolean;
  start: () => void;
  pause: () => void;
  reset: () => void;
  toggle: () => void;
}

/**
 * Wall-clock based stopwatch. Accumulates time from Date.now() so a throttled
 * background tab still reports the true elapsed time when it returns.
 */
export function useTimer(): Timer {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const accumulated = useRef(0);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const live = startedAt.current ? (Date.now() - startedAt.current) / 1000 : 0;
      setElapsed(accumulated.current + live);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running]);

  const start = useCallback(() => {
    if (startedAt.current === null) startedAt.current = Date.now();
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (startedAt.current !== null) {
      accumulated.current += (Date.now() - startedAt.current) / 1000;
      startedAt.current = null;
    }
    setElapsed(accumulated.current);
    setRunning(false);
  }, []);

  const reset = useCallback(() => {
    accumulated.current = 0;
    startedAt.current = null;
    setElapsed(0);
    setRunning(false);
  }, []);

  const toggle = useCallback(() => {
    if (running) pause();
    else start();
  }, [running, pause, start]);

  return { elapsed, running, start, pause, reset, toggle };
}
