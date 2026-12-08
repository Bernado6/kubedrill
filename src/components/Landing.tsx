import { statsFor, useStoredAttempts } from "../lib/attempts";
import { derivePlan, getLastQuestion, usePlan } from "../lib/prefs";
import { dueNow } from "../lib/queue";
import { questions } from "../lib/questions";
import { hrefFor } from "../lib/router";

const STEPS = [
  ["Place", "A 20-minute check on a live cluster shows what you already know."],
  ["Plan", "Give your exam date and weekly hours. Get a session for today."],
  ["Practise", "Timed, exam-style tasks, graded requirement by requirement."],
  ["Mock", "Full sets under exam rules, with a report on marks and minutes lost."],
  ["Book", "A readiness score tells you when to sit the real exam."],
];

const FEATURES = [
  ["no setup", "A cluster in seconds", "Open a question and the setup block builds the broken state on your cluster. Paste, wait, start the timer."],
  ["no repeats", "Skip what you know", "Full-marks questions drop out of the plan, so every session starts at your first real gap."],
  ["no guessing", "Graded on the live cluster", "A check block tests each requirement and shows which one you dropped. Cluster state only, never style."],
  ["smart review", "Misses come back", "Anything you failed or solved past the cap returns after a few days until you pass it in time."],
  ["speed", "Drills for the clock", "Short drills for imperative kubectl, YAML edits and context switching, where exam minutes are won."],
  ["always current", "Tracks the real curriculum", "Questions are tagged to the official domains and weights, and rewritten when the curriculum changes."],
];

const ANYWHERE = [
  ["Your own cluster", "Runs against any Kubernetes you have: k3s, minikube, kubeadm. Setup blocks declare what they need."],
  ["Nothing to install", "A static site. Clone, npm install, open. Attempts stay in your browser until you export them."],
  ["Light on data", "Text only. Question packs are JSON files, so practice works offline on a slow connection."],
  ["Yours to keep", "Every attempt exports to a JSON file you can commit, and every task exports to markdown."],
];

/** Layout of designs/Landing page@1x.png, with local data in place of sign-up and pricing. */
export function Landing() {
  const stored = useStoredAttempts();
  const plan = usePlan();
  const d = derivePlan(plan);
  const last = getLastQuestion();
  const ckad = questions.filter((q) => q.exam === "CKAD");
  const stats = ckad.map((q) => statsFor(q.id, stored));
  const attempted = stats.filter((s) => s.count > 0).length;
  const passed = stats.filter((s) => s.passed).length;
  const attempts = stats.reduce((s, x) => s + x.count, 0);
  const due = dueNow(stored);

  return (
    <div className="landing">
      <section className="hero">
        <div>
          <span className="pill"><span className="dot" /> CKAD · CKA · CKS</span>
          <h1 className="display xl">Get certified in Kubernetes.<br />Skip the busywork.</h1>
          <p className="hero-sub">Hands-on from the first minute.</p>
          <p className="lede">
            A real cluster in your homelab, exam-style tasks graded on cluster state, and a plan built backwards from your exam date. You only practise what you cannot yet do.
          </p>
          <ul className="checks">
            <li>Setup and check blocks, paste as-is</li>
            <li>Timed to the exam's per-task cap</li>
            <li>Works offline on your own cluster</li>
          </ul>
        </div>
        <aside className="panel start-card">
          <h2 className="h-lg">Start a session</h2>
          <p className="muted">
            {plan.exam} in {d.weeks} week{d.weeks === 1 ? "" : "s"} · {d.sessionsPerWeek} sessions a week
          </p>
          {due.length > 0 ? (
            <a className="btn btn-primary btn-block" href={hrefFor({ name: "due" })}>
              Review {due.length} due task{due.length === 1 ? "" : "s"}
            </a>
          ) : (
            <a className="btn btn-primary btn-block" href={last ? hrefFor({ name: "task", id: last }) : hrefFor({ name: "set", set: 1 })}>
              {last ? `Resume ${last}` : "Start Set 1"}
            </a>
          )}
          <div className="or">or</div>
          <a className="btn btn-block" href={hrefFor({ name: "mock" })}>Sit a mock exam</a>
          <a className="btn btn-block" href={hrefFor({ name: "list" })}>Browse all questions</a>
          <a className="btn btn-block" href={hrefFor({ name: "plan" })}>Change the plan</a>
          <dl className="mini-stats">
            <div><dt>Questions</dt><dd className="mono">{ckad.length}</dd></div>
            <div><dt>Attempted</dt><dd className="mono">{attempted}</dd></div>
            <div><dt>Full marks</dt><dd className="mono">{passed}</dd></div>
            <div><dt>Attempts</dt><dd className="mono">{attempts}</dd></div>
          </dl>
        </aside>
      </section>

      <section className="panel steps-panel">
        <p className="eyebrow">From sign-up to exam day</p>
        <h2 className="h-lg">Five steps, no detours</h2>
        <ol className="steps">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="step">
              <span className="step-no">{i + 1}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <h2 className="display">Every minute goes on something you cannot do yet.</h2>
        <p className="lede">Most prep time is lost to setup, re-watching what you know and guessing whether you are ready. This removes all three.</p>
        <div className="grid3">
          {FEATURES.map(([eyebrow, title, body]) => (
            <div key={title} className="panel feature">
              <p className="eyebrow">{eyebrow}</p>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="display">Pay once per exam. Not every month.</h2>
        <p className="lede">The question bank is free on your own cluster. Hosted labs, mock exams and plans are the paid part of the future platform, and are not in this build.</p>
        <div className="grid3 pricing">
          <div className="panel price">
            <h3>Free</h3>
            <div className="price-value">0</div>
            <ul>
              <li>Every question in the bank</li>
              <li>Setup and check scripts for your own cluster</li>
              <li>Readiness report</li>
              <li>History saved in your browser</li>
            </ul>
            <a className="btn btn-block" href={hrefFor({ name: "list" })}>Start free</a>
          </div>
          <div className="panel price hi">
            <div className="price-head"><h3>Exam Pass</h3><span className="badge">One exam</span></div>
            <div className="price-value">[PRICE] <small>once</small></div>
            <ul>
              <li>Everything in Free</li>
              <li>One-click browser labs</li>
              <li>Full mock exams with a report</li>
              <li>Plan from your exam date and smart review</li>
              <li>Access until you pass</li>
            </ul>
            <span className="btn btn-primary btn-block disabled">Planned</span>
          </div>
          <div className="panel price">
            <div className="price-head"><h3>All Exams</h3><span className="badge">All five</span></div>
            <div className="price-value">[PRICE] <small>once</small></div>
            <ul>
              <li>Everything in Exam Pass</li>
              <li>CKA, CKAD, CKS, KCNA and KCSA</li>
              <li>Shared progress where exams overlap</li>
              <li>Team seats and cohort view on request</li>
            </ul>
            <span className="btn btn-block disabled">Planned</span>
          </div>
        </div>
      </section>

      <section className="panel steps-panel">
        <h2 className="h-lg">Built for wherever you are</h2>
        <div className="grid4">
          {ANYWHERE.map(([title, body]) => (
            <div key={title} className="feature plain">
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel hi cta">
        <h2 className="display">Find out where you stand in 20 minutes.</h2>
        <p className="lede">Run one set under exam rules, read the report, then follow the plan.</p>
        <a className="btn btn-primary" href={hrefFor({ name: "set", set: 1 })}>Start Set 1</a>
      </section>
    </div>
  );
}
