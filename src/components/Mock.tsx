import { useState } from "react";
import { CKAD_DOMAINS, type Question } from "../schema";
import { questionById, questions } from "../lib/questions";
import { MOCK_CAP_MINUTES, mockReport } from "../lib/report";
import { Runner } from "./Runner";

// 16 tasks weighted like the exam: 25/20/20/20/15 → 4/3/3/3/3.
const COUNTS: Record<(typeof CKAD_DOMAINS)[number], number> = {
  "Configuration and Security": 4,
  "Design and Build": 3,
  "Deployment": 3,
  "Services and Networking": 3,
  "Observability and Maintenance": 3,
};

const KEY = "ckad-qb.mock.v1";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Every /opt/course path a question writes or reads; two tasks sharing one cannot sit in the same mock. */
function answerPaths(q: Question): Set<string> {
  return new Set(JSON.stringify(q).match(/\/opt\/course\/\d+\/[A-Za-z0-9_.-]+/g) ?? []);
}

function collides(picked: Question[]): boolean {
  const seen = new Map<string, string>();
  for (const q of picked) {
    for (const path of answerPaths(q)) {
      const other = seen.get(path);
      if (other && other !== q.id) return true;
      seen.set(path, q.id);
    }
  }
  return false;
}

function compose(): Question[] {
  // Namespaces are unique across the bank, so 16 setups coexist on the cluster;
  // answer files are numbered per domain, so redraw until no two tasks share one.
  for (let attempt = 0; attempt < 50; attempt++) {
    const picked: Question[] = [];
    for (const domain of CKAD_DOMAINS) {
      const pool = questions.filter((q) => q.exam === "CKAD" && q.domain === domain);
      picked.push(...shuffle(pool).slice(0, COUNTS[domain]));
    }
    if (!collides(picked)) return shuffle(picked);
  }
  throw new Error("could not compose a mock without shared answer files");
}

function loadSaved(): Question[] | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const ids = JSON.parse(raw) as string[];
    const qs = ids.map((id) => questionById.get(id)).filter((q): q is Question => !!q);
    return qs.length ? qs : null;
  } catch {
    return null;
  }
}

/** Mixed-domain mock exam: 16 tasks, one two-hour clock, grading only at the end. */
export function Mock() {
  const [tasks, setTasks] = useState<Question[] | null>(() => loadSaved());
  const [key, setKey] = useState(0);

  const fresh = () => {
    const t = compose();
    sessionStorage.setItem(KEY, JSON.stringify(t.map((q) => q.id)));
    setTasks(t);
    setKey((k) => k + 1);
  };

  if (!tasks) {
    return (
      <section className="panel">
        <p className="eyebrow">Mock exam</p>
        <h1 className="display">Sixteen tasks. Two hours. No answers until the end.</h1>
        <p className="lede">
          Tasks are drawn from every series and weighted like the exam: four from Configuration and Security, three each from the other domains. With the terminal open, the cluster is prepared for all sixteen before the clock starts, each task shows only its text, and submitting grades everything in one pass on cluster state.
        </p>
        <p className="muted">Do not reload the page during a mock; the task list is kept but progress is not. Nothing is recorded unless you submit.</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={fresh}>Compose a mock exam</button>
      </section>
    );
  }

  return (
    <>
      <Runner
        key={key}
        crumb="mock exam · mixed domains"
        title="CKAD mock exam"
        tasks={tasks}
        totalCap={MOCK_CAP_MINUTES}
        deferGrading
        showTaskLinks={false}
        report={mockReport}
        logTopic="Mock exam (16 tasks)"
        intro="Exam rules: Done records the time and moves on, Skip returns the task once at the end, checks and grading come only after the last task. Without the terminal, run ckad-reset and each setup by hand first."
      />
      <p className="muted tiny center">
        <button type="button" className="btn btn-sm" onClick={fresh}>Compose a different mock</button>
      </p>
    </>
  );
}
