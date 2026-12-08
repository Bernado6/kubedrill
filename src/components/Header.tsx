import { useStoredAttempts } from "../lib/attempts";
import { getLastQuestion } from "../lib/prefs";
import { dueNow } from "../lib/queue";
import { questionById } from "../lib/questions";
import { hrefFor, type Route } from "../lib/router";

const LINKS: { label: string; route: Route; match: Route["name"][] }[] = [
  { label: "Home", route: { name: "home" }, match: ["home"] },
  { label: "Questions", route: { name: "list" }, match: ["list", "task"] },
  { label: "Review", route: { name: "due" }, match: ["due"] },
  { label: "Mock exams", route: { name: "sets" }, match: ["sets", "set", "mock"] },
  { label: "Plan", route: { name: "plan" }, match: ["plan"] },
];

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
        <p className="crumb mono">
          <a href={hrefFor({ name: "list" })}>Questions</a>
          {q && <> / {q.exam} / Set {q.set}, task {q.taskInSet}</>}
        </p>
        <a className="btn" href={hrefFor({ name: "list" })}>
          Exit question
        </a>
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
      <a className="btn btn-primary" href={resume}>
        Resume practice
      </a>
    </header>
  );
}
