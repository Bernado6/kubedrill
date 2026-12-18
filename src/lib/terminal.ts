import { useSyncExternalStore } from "react";

// The in-app terminal. The app stays a static site: a ttyd process on the
// homelab node owns the real shell, and this module speaks ttyd's websocket
// protocol to it. Default location is same-origin under /term so one
// Cloudflare Access login covers both the app and the shell.
//
// Three small stores live here, all localStorage-backed where it matters:
//   settings  where ttyd is (base path or full URL)
//   lab       whether the split view is open and where the divider sits
//   bus       the live connection state and a send()/capture() API that any
//             component (CodeBlock's Run button, the Check step) can use

/* ------------------------------------------------------------------ */
/* settings                                                            */

const SETTINGS_KEY = "ckad-qb.terminal.v1";

export interface TerminalSettings {
  /** "/term" (same origin) or an absolute http(s) URL to a ttyd base path. */
  base: string;
  /** Font size in the terminal pane. */
  fontSize: number;
}

export const DEFAULT_TERMINAL: TerminalSettings = { base: "/term", fontSize: 15 };

let settingsCache: TerminalSettings | null = null;
const settingsListeners = new Set<() => void>();

function readSettings(): TerminalSettings {
  if (settingsCache) return settingsCache;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<TerminalSettings>) : {};
    settingsCache = {
      base: typeof parsed.base === "string" && parsed.base.trim() ? parsed.base.trim() : DEFAULT_TERMINAL.base,
      fontSize: typeof parsed.fontSize === "number" && parsed.fontSize >= 11 && parsed.fontSize <= 24 ? parsed.fontSize : DEFAULT_TERMINAL.fontSize,
    };
  } catch {
    settingsCache = DEFAULT_TERMINAL;
  }
  return settingsCache;
}

export function saveTerminalSettings(next: TerminalSettings): void {
  settingsCache = next;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  settingsListeners.forEach((l) => l());
}

export function useTerminalSettings(): TerminalSettings {
  return useSyncExternalStore(
    (l) => {
      settingsListeners.add(l);
      return () => settingsListeners.delete(l);
    },
    readSettings,
    () => DEFAULT_TERMINAL,
  );
}

/**
 * Websocket and token URLs for a ttyd base. ttyd serves its socket at
 * <base>/ws and its auth token at <base>/token. With -a, every `arg=` in the
 * query becomes an argument of the command: the first is the tmux session
 * name, the rest are key:value pairs from the Plan page for the banner.
 */
export function ttydUrls(base: string, session: string, extra: string[] = []): { ws: string; token: string } {
  const abs = /^https?:\/\//.test(base) ? new URL(base) : new URL(base, window.location.origin);
  const path = abs.pathname.replace(/\/+$/, "");
  const wsProto = abs.protocol === "https:" ? "wss:" : "ws:";
  const q = "?" + [session, ...extra].map((a) => `arg=${encodeURIComponent(a)}`).join("&");
  return {
    ws: `${wsProto}//${abs.host}${path}/ws${q}`,
    token: `${abs.protocol}//${abs.host}${path}/token`,
  };
}

/* ------------------------------------------------------------------ */
/* lab layout                                                          */

const LAB_KEY = "ckad-qb.lab.v1";

export interface LabLayout {
  open: boolean;
  /** Fraction of the width given to the task pane, 0.25–0.75. */
  split: number;
  /** Terminal fills the window; the task pane is hidden. */
  focus: boolean;
}

const DEFAULT_LAB: LabLayout = { open: false, split: 0.44, focus: false };
let labCache: LabLayout | null = null;
const labListeners = new Set<() => void>();

function readLab(): LabLayout {
  if (labCache) return labCache;
  try {
    const raw = localStorage.getItem(LAB_KEY);
    const p = raw ? (JSON.parse(raw) as Partial<LabLayout>) : {};
    labCache = {
      open: typeof p.open === "boolean" ? p.open : DEFAULT_LAB.open,
      split: typeof p.split === "number" ? Math.min(0.75, Math.max(0.25, p.split)) : DEFAULT_LAB.split,
      focus: false,
    };
  } catch {
    labCache = DEFAULT_LAB;
  }
  return labCache;
}

export function setLab(patch: Partial<LabLayout>): void {
  const next = { ...readLab(), ...patch };
  next.split = Math.min(0.75, Math.max(0.25, next.split));
  labCache = next;
  try {
    localStorage.setItem(LAB_KEY, JSON.stringify({ open: next.open, split: next.split }));
  } catch {
    // ignore
  }
  labListeners.forEach((l) => l());
}

export function useLab(): LabLayout {
  return useSyncExternalStore(
    (l) => {
      labListeners.add(l);
      return () => labListeners.delete(l);
    },
    readLab,
    () => DEFAULT_LAB,
  );
}

/* ------------------------------------------------------------------ */
/* the bus: connection state + send/capture                            */

export type LinkState = "off" | "connecting" | "open" | "reconnecting" | "closed" | "error";

/** What the current task expects; shown above the terminal so the context is never out of sight. */
export interface LabTask {
  id: string;
  context: string;
  namespace: string;
}

export interface BusSnapshot {
  state: LinkState;
  /** Human-readable detail for the status pill (close reason, retry count). */
  detail: string;
  task: LabTask | null;
  /** True while a capture is running. */
  capturing: boolean;
}

export interface TerminalLink {
  /** Raw bytes to the pty. */
  write(data: string): void;
  focus(): void;
}

let bus: BusSnapshot = { state: "off", detail: "", task: null, capturing: false };
const busListeners = new Set<() => void>();
let active: TerminalLink | null = null;
const outputListeners = new Set<(text: string) => void>();

function emit(patch: Partial<BusSnapshot>) {
  bus = { ...bus, ...patch };
  busListeners.forEach((l) => l());
}

export function useBus(): BusSnapshot {
  return useSyncExternalStore(
    (l) => {
      busListeners.add(l);
      return () => busListeners.delete(l);
    },
    () => bus,
    () => bus,
  );
}

/** Called by the active Terminal component as it connects and disconnects. */
export function setLinkState(state: LinkState, detail = ""): void {
  emit({ state, detail });
}

export function setActiveLink(link: TerminalLink | null): void {
  active = link;
}

/** Terminal components forward decoded output here so captures can read it. */
export function pushOutput(text: string): void {
  outputListeners.forEach((l) => l(text));
}

export function setLabTask(task: LabTask | null): void {
  if (bus.task?.id === task?.id && bus.task?.context === task?.context && bus.task?.namespace === task?.namespace) return;
  emit({ task });
}

export const isConnected = (): boolean => bus.state === "open" && active !== null;

/**
 * F12. The node's tmux config binds it to "leave copy mode" and to nothing at
 * all otherwise, so sending it first means a wheel-scrolled pane (orange
 * [n/m] top right, where keystrokes are swallowed) never eats a command.
 */
const WAKE = "\x1b[24~";

/**
 * Send text to the shell. Multi-line text is wrapped in a bracketed paste so
 * bash inserts it as one unit; `enter` appends a carriage return so it runs.
 * Single lines go as-is. Returns false when nothing is connected.
 */
export function sendToTerminal(text: string, opts: { enter?: boolean } = {}): boolean {
  if (!isConnected() || !active) return false;
  const enter = opts.enter ?? true;
  const body = text.replace(/\r\n/g, "\n").replace(/\n+$/, "");
  const multi = body.includes("\n");
  const payload = multi ? `\x1b[200~${body}\x1b[201~` : body;
  const link = active;
  link.write(WAKE);
  // A beat for tmux to drop copy mode before the text arrives.
  window.setTimeout(() => link.write(payload + (enter ? "\r" : "")), 40);
  link.focus();
  return true;
}

// Markers printed around a captured command. The command line echoes
// "@@QB[%s]@@" while the output shows "@@QB[BEGIN]@@", so the echo never matches.
const BEGIN = "@@QB[BEGIN]@@";
const END = "@@QB[END]@@";

/** Strip ANSI escapes, OSC sequences and carriage returns from pty output. */
export function cleanOutput(raw: string): string {
  return raw
    .replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, "")
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/\x1b[()][AB012]/g, "")
    .replace(/\x1b[=>78]/g, "")
    .replace(/\r/g, "");
}

/**
 * Run a command in the shell and resolve with its output. Used by the Check
 * step to pull `qb check <id>` back into the page. Rejects on timeout or when
 * nothing is connected.
 */
export function captureFromTerminal(command: string, timeoutMs = 90_000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isConnected()) return reject(new Error("terminal not connected"));
    if (bus.capturing) return reject(new Error("a capture is already running"));
    let buf = "";
    let started = false;
    const finish = (err?: Error, out?: string) => {
      outputListeners.delete(onOut);
      window.clearTimeout(timer);
      emit({ capturing: false });
      if (err) reject(err);
      else resolve(out ?? "");
    };
    const onOut = (chunk: string) => {
      buf += chunk;
      if (buf.length > 2_000_000) buf = buf.slice(-1_000_000);
      const clean = cleanOutput(buf);
      if (!started) {
        const i = clean.indexOf(BEGIN);
        if (i < 0) return;
        started = true;
        buf = buf.slice(buf.indexOf("BEGIN]@@") + "BEGIN]@@".length);
        return;
      }
      const j = clean.indexOf(END);
      if (j >= 0) finish(undefined, clean.slice(0, j).replace(/^\n+/, "").replace(/\n+$/, ""));
    };
    const timer = window.setTimeout(() => finish(new Error("timed out waiting for the command to finish")), timeoutMs);
    outputListeners.add(onOut);
    emit({ capturing: true });
    const line = `printf '\\n@@QB[%s]@@\\n' BEGIN; ${command.trim()} 2>&1; printf '\\n@@QB[%s]@@\\n' END`;
    if (!sendToTerminal(line)) finish(new Error("terminal not connected"));
  });
}

/** The two lines every task starts with, as one command for the Switch button. */
export function contextCommand(t: { context: string; namespace: string }): string {
  return `kubectl config use-context ${t.context} && kubectl config set-context --current --namespace=${t.namespace}`;
}
