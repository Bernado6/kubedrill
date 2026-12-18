import type { MistakeKind } from "../schema";
import { KIND_INFO, KIND_ORDER, shortDate } from "../lib/mistakes";
import { hrefFor } from "../lib/router";
import type { TrapEntry } from "../lib/traps";

/** Small label for a kind of slip; used in the attempt checklist and history. */
export function KindTag({ kind, guessed }: { kind: MistakeKind; guessed?: boolean }) {
  return (
    <span className={`kind-tag ${guessed ? "guess" : ""}`} title={guessed ? "kind guessed from the text; set it in the question file" : KIND_INFO[kind].rule}>
      {KIND_INFO[kind].label}
    </span>
  );
}

/** "9 Dec, 10 Dec" for the hit marker; at most three dates, then a count. */
function hitDates(hits: string[]): string {
  const shown = hits.slice(-3).map((d) => shortDate(d));
  const more = hits.length - shown.length;
  return shown.join(", ") + (more > 0 ? ` +${more}` : "");
}

/**
 * Plain bullets, one mistake per line: the mistake, then the fix in muted
 * text, then where it comes from and when you hit it. Nothing boxed, so a
 * list of a dozen still reads like a list.
 */
export function TrapList({ traps, showQuestion = true }: { traps: TrapEntry[]; showQuestion?: boolean }) {
  return (
    <ul className="mistakes">
      {traps.map((t) => (
        <li key={`${t.q.id}#${t.key}`} className={t.hits.length ? "hit" : ""}>
          {t.text}
          {t.fix && <span className="mistake-fix">{t.fix}</span>}
          {showQuestion && (
            <span className="mistake-src">
              <a className="mono" href={hrefFor({ name: "task", id: t.q.id })} title={t.q.topic}>{t.q.id}</a>
            </span>
          )}
          {t.hits.length > 0 && <span className="mistake-hit" title={t.hits.join(", ")}>you: {hitDates(t.hits)}</span>}
        </li>
      ))}
    </ul>
  );
}

/** The same bullets grouped under a small heading per kind, in the fixed kind order. */
export function TrapGroups({ traps, showQuestion = false }: { traps: TrapEntry[]; showQuestion?: boolean }) {
  const groups = KIND_ORDER.map((kind) => ({ kind, list: traps.filter((t) => t.kind === kind) })).filter((g) => g.list.length);
  return (
    <>
      {groups.map((g) => (
        <div key={g.kind} className="mistake-group">
          <h3 title={KIND_INFO[g.kind].rule}>{KIND_INFO[g.kind].label}</h3>
          <TrapList traps={g.list} showQuestion={showQuestion} />
        </div>
      ))}
    </>
  );
}
