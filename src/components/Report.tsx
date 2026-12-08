import type { ReactNode } from "react";
import type { ReportData } from "../lib/report";
import { pct } from "../lib/format";

interface Props {
  data: ReportData;
  /** Buttons under the sessions card. */
  actions?: ReactNode;
  /** Optional block rendered under the bars (e.g. a per-task table). */
  children?: ReactNode;
}

/** Layout of designs/Mock exam report@1x.png: verdict, four tiles, bars, next sessions. */
export function Report({ data, actions, children }: Props) {
  return (
    <section className="report">
      <p className="crumb mono">{data.crumb}</p>
      <h1 className="display">{data.headline}</h1>
      <p className="lede">{data.sub}</p>

      <div className="tiles">
        {data.tiles.map((t) => (
          <div key={t.label} className={`tile ${t.hi ? "hi" : ""}`}>
            <div className="tile-value">{t.value}</div>
            <div className="tile-label">{t.label}</div>
          </div>
        ))}
      </div>

      <div className="report-grid">
        <div className="panel">
          <h2 className="h-lg">{data.barsTitle}</h2>
          <p className="muted">{data.barsHint}</p>
          <ul className="bars">
            {data.bars.map((b) => {
              const ratio = b.available ? b.earned / b.available : 0;
              const tone = b.empty ? "" : ratio >= 0.66 ? "ok" : ratio >= 0.4 ? "warn" : "bad";
              return (
                <li key={b.label}>
                  <div className="bar-head">
                    <span>{b.label}</span>
                    <span className={`mono ${tone}`}>{b.empty ?? `${b.earned} of ${b.available}`}</span>
                  </div>
                  <div className="bar-track" style={{ width: `${Math.max(20, Math.min(100, b.available * 4))}%` }}>
                    <div className={`bar-fill ${tone}`} style={{ width: `${pct(b.earned, b.available)}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          {children}
        </div>

        <aside className="panel hi sessions">
          <p className="eyebrow">Your next three sessions</p>
          {data.sessions.map((s) => (
            <div key={s.title} className="session">
              <h3>{s.title}</h3>
              <p>
                {s.body}
                {s.href && (
                  <>
                    {" "}
                    <a href={s.href}>{s.linkText ?? "open"}</a>
                  </>
                )}
              </p>
            </div>
          ))}
          {actions && <div className="session-actions">{actions}</div>}
        </aside>
      </div>
    </section>
  );
}
