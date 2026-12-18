import { useStoredAttempts } from "../lib/attempts";
import { getLastQuestion } from "../lib/prefs";
import { dueNow } from "../lib/queue";
import { questionById } from "../lib/questions";
import { hrefFor, type Route } from "../lib/router";
import { setLab, useBus, useLab } from "../lib/terminal";
import { SetStrip } from "./SetNav";

const LINKS: { label: string; route: Route; match: Route["name"][] }[] = [
  { label: "Home", route: { name: "home" }, match: ["home"] },
  { label: "Questions", route: { name: "list" }, match: ["list", "task"] },
  { label: "Review", route: { name: "due" }, match: ["due"] },
  { label: "Mistakes", route: { name: "mistakes" }, match: ["mistakes"] },
  { label: "Tutor", route: { name: "tutor" }, match: ["tutor"] },
  { label: "Mock exams", route: { name: "sets" }, match: ["sets", "set", "mock"] },
  { label: "Plan", route: { name: "plan" }, match: ["plan"] },
];

/** Opens or hides the split view with the homelab shell. A dot shows the link state while it is open. */
function TerminalToggle() {
  const lab = useLab();
  const bus = useBus();
  const tone = !lab.open ? "" : bus.state === "open" ? "ok" : bus.state === "connecting" || bus.state === "reconnecting" ? "warn" : "bad";
  return (
    <button
      type="button"
      className={`btn term-toggle ${lab.open ? "on" : ""}`}
      title={lab.open ? "Hide the terminal" : "Open a terminal on the homelab node beside the task"}
      onClick={() => setLab({ open: !lab.open, focus: false })}
    >
      <span className={`lab-dot ${tone}`} />
      Terminal
    </button>
  );
}

export function Header({ route }: { route: Route }) {
  const stored = useStoredAttempts();
  const due = dueNow(stored).length;
  const last = getLastQuestion();
  const resume = last ? hrefFor({ name: "task", id: last }) : hrefFor({ name: "sets" });

  // Inside a question the header becomes a breadcrumb plus an exit, as in the workspace design.
  if (route.name === "task") {
    const q = questionById.get(route.id);
    return (
      <header className="top">
        <a className="brand" href={hrefFor({ name: "home" })}>
          kubedrill
        </a>
        <div className="crumb-wrap">
          <p className="crumb mono">
            <a href={hrefFor({ name: "list" })}>Questions</a>
            {q && <> / {q.exam} / <a href={hrefFor({ name: "set", set: q.set })}>{q.domain}</a></>}
          </p>
          {q && <SetStrip q={q} />}
        </div>
        <div className="inline">
          <TerminalToggle />
          <a className="btn" href={hrefFor({ name: "list" })}>
            All questions
          </a>
        </div>
      </header>
    );
  }

  return (
    <header className="top">
      <a className="brand" href={hrefFor({ name: "home" })}>
        kubedrill
      </a>
      <nav className="nav">
        {LINKS.map((l) => (
          <a key={l.label} className={l.match.includes(route.name) ? "active" : ""} href={hrefFor(l.route)}>
            {l.label}
            {l.label === "Review" && due > 0 && <span className="pill-count">{due}</span>}
          </a>
        ))}
      </nav>
      <div className="inline">
        <TerminalToggle />
        <a className="btn btn-primary" href={resume}>
          Resume practice
        </a>
      </div>
    </header>
  );
}
