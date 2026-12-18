import type { Timer as TimerState } from "../hooks/useTimer";
import { fmtClock } from "../lib/format";

interface Props {
  timer: TimerState;
  capMinutes: number;
  label?: string;
}

export function timerTone(elapsedSeconds: number, capMinutes: number): "ok" | "warn" | "bad" {
  const cap = capMinutes * 60;
  if (elapsedSeconds >= cap) return "bad";
  if (elapsedSeconds >= cap * 0.8) return "warn";
  return "ok";
}

/** Seconds left to the cap (never below zero) and seconds over it (zero until the cap passes). */
export function remaining(elapsedSeconds: number, capMinutes: number): { left: number; over: number } {
  const cap = capMinutes * 60;
  return { left: Math.max(0, cap - elapsedSeconds), over: Math.max(0, elapsedSeconds - cap) };
}

/** Sticky countdown bar. Counts down to the cap, amber at 80%, red and "over by" past it. */
export function Timer({ timer, capMinutes, label = "Task timer" }: Props) {
  const tone = timerTone(timer.elapsed, capMinutes);
  const { left, over } = remaining(timer.elapsed, capMinutes);
  return (
    <div className={`timer tone-${tone}`} role="timer" aria-live="off">
      <span className="timer-label">{label}</span>
      <span className="timer-clock">{fmtClock(left)}</span>
      <span className="timer-cap">
        {over > 0 ? <strong>over by {fmtClock(over)}</strong> : `left of ${capMinutes}:00`}
      </span>
      <span className="timer-actions">
        <button type="button" className="btn btn-primary" onClick={timer.toggle}>
          {timer.running ? "Pause" : timer.elapsed > 0 ? "Resume" : "Start"}
        </button>
        <button type="button" className="btn" onClick={timer.reset} disabled={timer.elapsed === 0}>
          Reset
        </button>
      </span>
    </div>
  );
}
