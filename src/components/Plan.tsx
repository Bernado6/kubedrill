import { derivePlan, savePlan, usePlan, type Plan as PlanT } from "../lib/prefs";
import { hrefFor } from "../lib/router";

const EXAMS: { id: PlanT["exam"] | "KCNA" | "KCSA"; enabled: boolean }[] = [
  { id: "CKA", enabled: true },
  { id: "CKAD", enabled: true },
  { id: "CKS", enabled: true },
  { id: "KCNA", enabled: false },
  { id: "KCSA", enabled: false },
];

const EXPERIENCE: { id: PlanT["experience"]; label: string }[] = [
  { id: "new", label: "New to it" },
  { id: "little", label: "Used it a little" },
  { id: "work", label: "Use it at work" },
];

function rows(plan: PlanT, weeks: number, mocks: number): { when: string; title: string; body: string }[] {
  const out: { when: string; title: string; body: string }[] = [];
  const first =
    plan.experience === "new"
      ? { title: "Fundamentals and first gaps", body: "kubectl basics, Pods, Deployments and Services on your cluster, then the two weakest topics Set 1 finds." }
      : plan.experience === "work"
        ? { title: "Placement and speed", body: "Run Set 1 under exam rules today. Expect the marks to be fine and the minutes to be the problem." }
        : { title: "Placement and first gaps", body: "Run Set 1 today, then the two weakest topics it finds." };
  out.push({ when: "Week 1", ...first });
  const domainWeeks = weeks - 3;
  if (domainWeeks >= 1) {
    out.push({
      when: domainWeeks === 1 ? "Week 2" : `Weeks 2–${domainWeeks + 1}`,
      title: "Domain work, heaviest first",
      body: "Configuration and Security, then Design and Build, Deployment, Networking, Observability. Each session mixes new questions with review of earlier misses.",
    });
  }
  if (weeks >= 3) {
    out.push({
      when: weeks >= 4 ? "Last 2 weeks" : "Week before",
      title: "Mock exams",
      body: `${mocks} full set${mocks === 1 ? "" : "s"} under exam rules, plus the Killer.sh sessions. The day after each one is spent only on what the report flags.`,
    });
  }
  out.push({ when: "Exam week", title: "Speed and rest", body: "Short kubectl speed drills, a light review of flagged questions, and nothing the day before." });
  return out;
}

/** Layout of designs/Study plan@1x.png. The plan is saved in the browser. */
export function Plan() {
  const plan = usePlan();
  const d = derivePlan(plan);
  const update = (patch: Partial<PlanT>) => savePlan({ ...plan, ...patch });

  return (
    <div className="plan">
      <h1 className="display xl">Tell us the date.<br />We work backwards.</h1>
      <p className="lede">Four answers are enough. Change them any time and the plan rebuilds.</p>

      <div className="plan-grid">
        <aside className="panel plan-form">
          <label className="field">
            <span>Which exam?</span>
            <div className="chips">
              {EXAMS.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`chip ${plan.exam === e.id ? "on" : ""}`}
                  disabled={!e.enabled}
                  title={e.enabled ? undefined : "No questions for this exam yet"}
                  onClick={() => e.enabled && update({ exam: e.id as PlanT["exam"] })}
                >
                  {e.id}
                </button>
              ))}
            </div>
          </label>

          <label className="field">
            <span>When is your exam?</span>
            <input type="date" value={plan.examDate} onChange={(e) => e.target.value && update({ examDate: e.target.value })} />
            <small className="muted">Not booked yet? Pick a target; the report tells you when you are ready to book.</small>
          </label>

          <label className="field">
            <span className="between">Hours you can give each week <strong className="ok mono">{plan.hoursPerWeek} h</strong></span>
            <input type="range" min={1} max={20} step={1} value={plan.hoursPerWeek} onChange={(e) => update({ hoursPerWeek: Number(e.target.value) })} />
          </label>

          <label className="field">
            <span>How much Kubernetes have you used?</span>
            <div className="chips">
              {EXPERIENCE.map((x) => (
                <button key={x.id} type="button" className={`chip ${plan.experience === x.id ? "on" : ""}`} onClick={() => update({ experience: x.id })}>
                  {x.label}
                </button>
              ))}
            </div>
          </label>
        </aside>

        <div>
          <div className="tiles three">
            <div className="tile"><div className="tile-value">{d.weeks}</div><div className="tile-label">weeks to exam day</div></div>
            <div className="tile"><div className="tile-value">{d.sessionsPerWeek}</div><div className="tile-label">25-minute sessions a week</div></div>
            <div className="tile"><div className="tile-value">{d.mocks}</div><div className="tile-label">full mock exams</div></div>
          </div>

          <section className="panel">
            <h2 className="h-lg">Your {plan.exam} plan</h2>
            <ol className="plan-rows">
              {rows(plan, d.weeks, d.mocks).map((r) => (
                <li key={r.when}>
                  <span className="mono ok when">{r.when}</span>
                  <div>
                    <h3>{r.title}</h3>
                    <p>{r.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            {d.days < 0 && <p className="bad">That date is in the past. Pick the next target.</p>}
          </section>

          <section className="panel hi">
            <p className="eyebrow">Today · about 40 minutes</p>
            <h2 className="h-lg">Placement check</h2>
            <p>Set 1 under exam rules: five Services and Networking tasks. Anything you pass at full marks comes off your plan.</p>
            <div className="inline wrap">
              <a className="btn btn-primary" href={hrefFor({ name: "set", set: 1 })}>Start Set 1</a>
              <a className="btn" href={hrefFor({ name: "sets" })}>Save and see the report</a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
