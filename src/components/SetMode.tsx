import { questionsInSet } from "../lib/questions";
import { setReport } from "../lib/report";
import { SET_DOMAIN, setSeries } from "../lib/sets";
import { Runner } from "./Runner";

/** One set of a domain, graded task by task. */
export function SetMode({ set }: { set: number }) {
  const tasks = questionsInSet("CKAD", set);
  const domain = SET_DOMAIN[set] ?? `Set ${set}`;

  if (tasks.length === 0) {
    return (
      <section className="panel">
        <h1>Set {set}: {domain}</h1>
        <p className="muted">No questions written for this set yet. Add them with <code>/add-question</code> after a drill.</p>
      </section>
    );
  }

  return (
    <Runner
      crumb={`set ${set} · series ${setSeries(set)}`}
      title={domain}
      tasks={tasks}
      totalCap={tasks.reduce((s, q) => s + q.capMinutes, 0)}
      deferGrading={false}
      showTaskLinks
      report={(ts, results) => setReport(set, domain, ts, results)}
      logTopic={`Set ${set}: ${domain}`}
      intro="Run ckad-reset first. State persists across tasks; skipped tasks return at the end. Each task is graded as soon as you say Done."
    />
  );
}
