import type { Timer } from "../hooks/useTimer";
import { fmtClock } from "../lib/format";
import { remaining, timerTone } from "./Timer";

interface Props {
  timer: Timer;
  capMinutes: number;
}

/** The timer card from designs/Question workspace@1x.png, counting down to the cap. */
export function TimerCard({ timer, capMinutes }: Props) {
  const tone = timerTone(timer.elapsed, capMinutes);
  const { left, over } = remaining(timer.elapsed, capMinutes);
  return (
    <section className={`panel timer-card tone-${tone}`}>
      <p className="eyebrow">Time left · cap {capMinutes}:00</p>
      <div className="timer-big mono">{fmtClock(left)}</div>
      <p className="muted tiny">
        {timer.running
          ? over > 0
            ? `Over the cap by ${fmtClock(over)}. Finish, then check.`
            : tone === "warn"
              ? "Near the cap. Wrap up."
              : "Running. Stop the clock when you say done."
          : timer.elapsed > 0
            ? over > 0
              ? `Paused, over the cap by ${fmtClock(over)}.`
              : "Paused."
            : "Starts when you start the task."}
      </p>
      <div className="inline">
        <button type="button" className="btn btn-primary" onClick={timer.toggle}>
          {timer.running ? "Pause" : timer.elapsed > 0 ? "Resume" : "Start"}
        </button>
        <button type="button" className="btn" onClick={timer.reset} disabled={timer.elapsed === 0}>
          Reset
        </button>
      </div>
    </section>
  );
}
