import { useMemo, useState } from "react";
import { CATEGORY_LABEL, missingPrimers, primers, questionsUsing } from "../lib/primers";
import type { PrimerCategory } from "../lib/primerText";
import { humanSlug } from "../lib/primerText";
import { allDomains } from "../lib/questions";
import { hrefFor } from "../lib/router";
import { PrimerCard } from "./Tutor";

/** Every primer on one page: the Kubernetes ideas and the Linux skills, each with the tasks that lead to it. */
export function TutorPage() {
  const [category, setCategory] = useState<PrimerCategory | "">("");
  const [domain, setDomain] = useState("");
  const [search, setSearch] = useState("");
  const domains = useMemo(() => allDomains(), []);
  const missing = useMemo(() => missingPrimers(), []);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return primers
      .map((p) => ({ p, used: questionsUsing(p) }))
      .filter(({ p, used }) => {
        if (category && p.category !== category) return false;
        if (domain && !used.some((q) => q.domain === domain)) return false;
        if (needle && ![p.title, p.oneLiner, p.body].join(" ").toLowerCase().includes(needle)) return false;
        return true;
      });
  }, [category, domain, search]);

  const k8sCount = primers.filter((p) => p.category === "kubernetes").length;
  const linuxCount = primers.length - k8sCount;
  const slugCount = k8sCount + missing.length;

  return (
    <div>
      <p className="eyebrow">Tutor</p>
      <h1 className="display">The ideas under the tasks, explained like a person would.</h1>
      <p className="lede">
        Two shelves. Kubernetes primers are attached to tasks by concept. Linux primers attach themselves to any task whose solution types that construct. Each one says the idea in a sentence, in plain words, shows it on your cluster, and names where it bites.
      </p>

      <div className="tiles three">
        <div className="tile"><div className="tile-value">{k8sCount}</div><div className="tile-label">Kubernetes primers written, of {slugCount} concepts the tasks name</div></div>
        <div className="tile"><div className="tile-value">{linuxCount}</div><div className="tile-label">Linux shell primers</div></div>
        <div className="tile"><div className="tile-value">{missing.length}</div><div className="tile-label">concepts still to write, as their tasks get drilled</div></div>
      </div>

      <section className="filters">
        <input type="search" placeholder="Search primers…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
        <select value={category} onChange={(e) => setCategory(e.target.value as PrimerCategory | "")} aria-label="Shelf">
          <option value="">Both shelves</option>
          <option value="kubernetes">{CATEGORY_LABEL.kubernetes}</option>
          <option value="linux">{CATEGORY_LABEL.linux}</option>
        </select>
        <select value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domain">
          <option value="">All domains</option>
          {domains.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </section>

      {(["kubernetes", "linux"] as const).map((cat) => {
        const list = rows.filter((r) => r.p.category === cat);
        if (!list.length) return null;
        return (
          <section className="panel" key={cat}>
            <div className="panel-head">
              <h2>{CATEGORY_LABEL[cat]}</h2>
              <span className="muted">{list.length}</span>
            </div>
            {list.map(({ p, used }) => (
              <div key={p.slug} className="primer-row">
                <PrimerCard primer={p} />
                <p className="muted tiny primer-used">
                  {used.length ? <>Under {used.length} task{used.length === 1 ? "" : "s"}: </> : "Not attached to a task yet"}
                  {used.slice(0, 6).map((q, i) => (
                    <span key={q.id}>{i > 0 && ", "}<a className="mono" href={hrefFor({ name: "task", id: q.id })} title={q.topic}>{q.id}</a></span>
                  ))}
                  {used.length > 6 && ` +${used.length - 6}`}
                </p>
              </div>
            ))}
          </section>
        );
      })}

      {rows.length === 0 && <section className="panel"><p className="muted center">No primers match.</p></section>}

      {missing.length > 0 && !category && !search && (
        <details className="panel missing-list">
          <summary><strong>Still to write</strong> <span className="muted">{missing.length} concepts named by tasks, most-used first</span></summary>
          <ul className="tiny">
            {missing.map((m) => (
              <li key={m.slug}>
                <span className="mono">{m.slug}</span> <span className="muted">· {humanSlug(m.slug)} · </span>
                {m.questions.slice(0, 4).map((q, i) => (
                  <span key={q.id}>{i > 0 && ", "}<a className="mono" href={hrefFor({ name: "task", id: q.id })}>{q.id}</a></span>
                ))}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
