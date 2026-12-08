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

/** Sticky stopwatch bar. Amber at 80% of the cap, red at the cap. */
export function Timer({ timer, capMinutes, label = "Task timer" }: Props) {
  const tone = timerTone(timer.elapsed, capMinutes);
  const over = timer.elapsed - capMinutes * 60;
  return (
    <div className={`timer tone-${tone}`} role="timer" aria-live="off">
      <span className="timer-label">{label}</span>
      <span className="timer-clock">{fmtClock(timer.elapsed)}</span>
      <span className="timer-cap">
        cap {capMinutes}:00
        {over > 0 && <strong> · over by {fmtClock(over)}</strong>}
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
