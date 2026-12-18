import { useEffect, useState } from "react";
import { derivePlan, usePlan } from "../lib/prefs";
import {
  contextCommand,
  saveTerminalSettings,
  sendToTerminal,
  setActiveLink,
  setLab,
  setLinkState,
  useBus,
  useLab,
  useTerminalSettings,
  type LinkState,
} from "../lib/terminal";
import { Terminal } from "./Terminal";

interface Tab {
  session: string;
}

/** The Kubernetes helm mark, drawn inline so it takes the chip's colour. */
function KubeMark() {
  return (
    <svg className="kube-mark" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 2.5L27.7 8.2v12.6L16 29.5 4.3 20.8V8.2L16 2.5z" fill="currentColor" fillOpacity="0.18" />
      <circle cx="16" cy="16" r="5" />
      <circle cx="16" cy="16" r="1.6" fill="currentColor" />
      <path d="M16 7v4M16 21v4M7.8 11.5l3.5 2M20.7 18.5l3.5 2M24.2 11.5l-3.5 2M11.3 18.5l-3.5 2" />
    </svg>
  );
}

const PILL: Record<LinkState, { label: string; tone: string }> = {
  off: { label: "off", tone: "muted" },
  connecting: { label: "connecting", tone: "warn" },
  open: { label: "connected", tone: "ok" },
  reconnecting: { label: "reconnecting", tone: "warn" },
  closed: { label: "disconnected", tone: "bad" },
  error: { label: "no route", tone: "bad" },
};

/**
 * The right half of the split view: terminal tabs on the homelab node, the
 * context the current task expects, and the connection controls. Each tab is
 * a tmux session named after it, so a reload or a dropped link lands back in
 * the same shell.
 */
export function LabPane() {
  const settings = useTerminalSettings();
  const bus = useBus();
  const lab = useLab();
  // The Plan page's numbers ride along on each connection so the node's welcome banner matches the app.
  const plan = usePlan();
  const derived = derivePlan(plan);
  const planArgs = [`exam:${plan.exam}`, `date:${plan.examDate}`, `hours:${plan.hoursPerWeek}`, `sessions:${derived.sessionsPerWeek}`, `mocks:${derived.mocks}`];
  const [tabs, setTabs] = useState<Tab[]>([{ session: "drill" }]);
  const [current, setCurrent] = useState("drill");
  const [generation, setGeneration] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [base, setBase] = useState(settings.base);

  // Leaving the pane leaves nothing on the bus pointing at a disposed terminal.
  useEffect(() => {
    return () => {
      setActiveLink(null);
      setLinkState("off");
    };
  }, []);

  useEffect(() => setBase(settings.base), [settings.base]);

  const addTab = () => {
    let n = tabs.length + 1;
    while (tabs.some((t) => t.session === `drill-${n}`)) n += 1;
    const session = `drill-${n}`;
    setTabs([...tabs, { session }]);
    setCurrent(session);
  };
  const closeTab = (session: string) => {
    if (tabs.length === 1) return;
    const rest = tabs.filter((t) => t.session !== session);
    setTabs(rest);
    if (current === session) setCurrent(rest[rest.length - 1].session);
  };

  const pill = PILL[bus.state];
  const failed = bus.state === "closed" || bus.state === "error";
  const fontStep = (d: number) => saveTerminalSettings({ ...settings, fontSize: Math.min(24, Math.max(11, settings.fontSize + d)) });

  return (
    <section className="lab-pane" aria-label="Terminal">
      <header className="lab-head">
        <div className="lab-tabs" role="tablist">
          {tabs.map((t) => (
            <span key={t.session} className={`lab-tab ${t.session === current ? "on" : ""}`}>
              <button type="button" role="tab" aria-selected={t.session === current} onClick={() => setCurrent(t.session)}>
                {t.session}
              </button>
              {tabs.length > 1 && (
                <button type="button" className="lab-tab-x" title={`Close ${t.session} (the tmux session stays on the node)`} onClick={() => closeTab(t.session)}>
                  ×
                </button>
              )}
            </span>
          ))}
          <button type="button" className="lab-tab-add" title="New terminal (another tmux session)" onClick={addTab}>
            +
          </button>
        </div>
        <div className="lab-tools">
          <span className={`lab-pill ${pill.tone}`} title={bus.detail || undefined}>
            <span className="lab-dot" />
            {pill.label}
            {bus.capturing && " · capturing"}
          </span>
          <button type="button" className="btn btn-sm" title="Smaller text" onClick={() => fontStep(-1)}>A−</button>
          <button type="button" className="btn btn-sm" title="Larger text" onClick={() => fontStep(1)}>A+</button>
          <button type="button" className="btn btn-sm" title="Drop and reopen the connection" onClick={() => setGeneration((g) => g + 1)}>
            Reconnect
          </button>
          <button type="button" className={`btn btn-sm ${showSettings ? "on" : ""}`} title="Where the terminal lives" onClick={() => setShowSettings((s) => !s)}>
            ⚙
          </button>
          <button type="button" className="btn btn-sm" title={lab.focus ? "Show the task again" : "Terminal only"} onClick={() => setLab({ focus: !lab.focus })}>
            {lab.focus ? "⇤" : "⇥"}
          </button>
          <button type="button" className="btn btn-sm" title="Hide the terminal" onClick={() => setLab({ open: false, focus: false })}>
            ✕
          </button>
        </div>
      </header>

      <div className="lab-ctx">
        {bus.task ? (
          <>
            <span className="muted tiny">This task expects</span>
            <code className="lab-chip">
              <KubeMark />
              {bus.task.context}
            </code>
            <span className="muted tiny">namespace</span>
            <code className="lab-chip">{bus.task.namespace}</code>
            <button
              type="button"
              className="btn btn-sm"
              disabled={bus.state !== "open"}
              title="Run kubectl config use-context and set the namespace in the terminal"
              onClick={() => bus.task && sendToTerminal(contextCommand(bus.task))}
            >
              Switch
            </button>
          </>
        ) : (
          <span className="muted tiny">No task open. Open one and its context and namespace appear here, with a Switch button.</span>
        )}
        <span className="muted tiny lab-ctx-note">the shell's real context / namespace: bottom-right of the terminal</span>
      </div>

      {(showSettings || (failed && bus.state === "error")) && (
        <form
          className="lab-settings"
          onSubmit={(e) => {
            e.preventDefault();
            saveTerminalSettings({ ...settings, base: base.trim() || "/term" });
            setShowSettings(false);
            setGeneration((g) => g + 1);
          }}
        >
          <label>
            <span className="muted tiny">ttyd base path or URL</span>
            <input className="mono" value={base} onChange={(e) => setBase(e.target.value)} placeholder="/term" spellCheck={false} />
          </label>
          <button type="submit" className="btn btn-primary btn-sm">Save and connect</button>
          <p className="muted tiny">
            Default <code>/term</code> is served next to the app behind Cloudflare Access. For a laptop dev server, <code>npm run dev</code> proxies <code>/term</code> to <code>KUBEDRILL_TERM</code>. Setup steps: <code>deploy/terminal/README.md</code>.
          </p>
        </form>
      )}

      <div className="lab-body">
        {tabs.map((t) => (
          <Terminal key={t.session} session={t.session} settings={settings} active={t.session === current} generation={generation} args={planArgs} />
        ))}
      </div>
    </section>
  );
}
