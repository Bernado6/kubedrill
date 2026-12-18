import type { Question } from "../schema";
import { CATEGORY_LABEL, kubernetesPrimersFor, linuxPrimersFor, questionsUsing } from "../lib/primers";
import type { Primer } from "../lib/primerText";
import { humanSlug } from "../lib/primerText";
import { hrefFor } from "../lib/router";
import { namesFor } from "../lib/text";
import { Markdown } from "./Markdown";
import { RichText } from "./RichText";

type Mode = "prepare" | "solve" | "review";

const HEAD: Record<Mode, { eyebrow: string; note: string }> = {
  prepare: { eyebrow: "Tutor · the ideas under this task, read before the clock", note: "Understanding first, then speed. Open what is new; skip what you own." },
  solve: { eyebrow: "Tutor · closed while the clock runs", note: "Titles only. Opening one now is a hint: fine when you are stuck, log the attempt as assisted." },
  review: { eyebrow: "Tutor · what the task was really about", note: "If a check failed, the primer behind it is usually here." },
};

/** One primer as a collapsible card. `quiet` hides the one-liner, for the Solve step. */
export function PrimerCard({ primer, quiet = false, here, names = [] }: { primer: Primer; quiet?: boolean; here?: string; names?: Question["names"] }) {
  const others = questionsUsing(primer).filter((q) => q.id !== here).slice(0, 4);
  return (
    <details className="primer">
      <summary>
        <strong>{primer.title}</strong>
        {!quiet && <span className="muted"><RichText text={primer.oneLiner} /></span>}
      </summary>
      <div className="primer-body">
        <Markdown text={primer.body} names={names} />
        {others.length > 0 && (
          <p className="muted tiny">
            Also under:{" "}
            {others.map((q, i) => (
              <span key={q.id}>{i > 0 && ", "}<a className="mono" href={hrefFor({ name: "task", id: q.id })} title={q.topic}>{q.id}</a></span>
            ))}
          </p>
        )}
      </div>
    </details>
  );
}

/** The tutor panel inside a task: Kubernetes concepts from the question, Linux skills from its solution. */
export function Tutor({ question, mode }: { question: Question; mode: Mode }) {
  const k8s = kubernetesPrimersFor(question);
  const linux = linuxPrimersFor(question);
  if (!k8s.length && !linux.length) return null;
  const names = namesFor(question);
  const h = HEAD[mode];
  return (
    <section className="panel tutor">
      <div className="panel-head">
        <p className="eyebrow">{h.eyebrow}</p>
        <a className="tiny" href={hrefFor({ name: "tutor" })}>all primers</a>
      </div>
      <p className="muted tiny">{h.note}</p>
      {k8s.length > 0 && (
        <>
          <h3 className="shelf">{CATEGORY_LABEL.kubernetes}</h3>
          {k8s.map((c) =>
            c.primer ? (
              <PrimerCard key={c.slug} primer={c.primer} quiet={mode === "solve"} here={question.id} names={names} />
            ) : (
              <p key={c.slug} className="primer-missing muted tiny">{humanSlug(c.slug)} <span>· primer not written yet</span></p>
            ),
          )}
        </>
      )}
      {linux.length > 0 && (
        <>
          <h3 className="shelf">{CATEGORY_LABEL.linux}</h3>
          {linux.map((p) => <PrimerCard key={p.slug} primer={p} quiet={mode === "solve"} here={question.id} names={names} />)}
        </>
      )}
    </section>
  );
}
