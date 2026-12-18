import { useEffect, useRef } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { pushOutput, setActiveLink, setLinkState, ttydUrls, type LinkState, type TerminalLink, type TerminalSettings } from "../lib/terminal";

interface Props {
  /** tmux session name on the node; one per tab. */
  session: string;
  settings: TerminalSettings;
  /** Shown tab. Hidden tabs stay connected but do not report state. */
  active: boolean;
  /** Bumped by the Reconnect button to force a fresh connection. */
  generation: number;
  /** Extra ttyd args (plan key:value pairs for the banner); read at connect time, never forces a reconnect. */
  args?: string[];
}

// ttyd's wire protocol: one leading byte says what the rest is.
const OUTPUT = "0";
const INPUT = "0";
const RESIZE = "1";

const MAX_RETRIES = 6;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

interface Api {
  link: TerminalLink;
  fit: () => void;
  state: LinkState;
  detail: string;
}

/**
 * One xterm.js instance wired to ttyd over a websocket. Reconnects with
 * backoff; tmux on the node keeps the shell alive between connections, so a
 * dropped remote link costs nothing but a few seconds.
 */
export function Terminal({ session, settings, active, generation, args = [] }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const argsRef = useRef(args);
  argsRef.current = args;
  const apiRef = useRef<Api | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const term = new XTerm({
      fontFamily: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace',
      fontSize: settings.fontSize,
      lineHeight: 1.35,
      cursorBlink: true,
      cursorStyle: "block",
      scrollback: 8000,
      // tmux owns the mouse (wheel scrolls its history); Option+drag selects text for Cmd+C.
      macOptionClickForcesSelection: true,
      theme: {
        background: "#0b1120",
        foreground: "#e2e8f0",
        cursor: "#4ade80",
        cursorAccent: "#0b1120",
        selectionBackground: "rgba(74, 222, 128, 0.45)",
        selectionForeground: "#06130b",
        black: "#0b1120",
        brightBlack: "#64748b",
        red: "#ef4444",
        green: "#4ade80",
        brightGreen: "#86efac",
        yellow: "#f59e0b",
        blue: "#60a5fa",
        magenta: "#c084fc",
        cyan: "#38bdf8",
        white: "#f8fafc",
        brightWhite: "#ffffff",
      },
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    // OSC 52: tmux copies a mouse selection by sending "52;<selection>;<base64>".
    // tmux leaves the selection field empty, which the stock clipboard addon
    // ignores, so handle it here: empty or "c" means the system clipboard.
    const osc52 = term.parser.registerOscHandler(52, (data) => {
      const i = data.indexOf(";");
      if (i < 0) return false;
      const selection = data.slice(0, i) || "c";
      const payload = data.slice(i + 1);
      if (payload === "?" || !selection.includes("c")) return true; // no read-back, no primary/cut buffers
      try {
        const bytes = Uint8Array.from(atob(payload), (ch) => ch.charCodeAt(0));
        void navigator.clipboard.writeText(new TextDecoder().decode(bytes));
      } catch {
        // malformed payload: ignore
      }
      return true;
    });
    term.open(host);

    let socket: WebSocket | null = null;
    let retries = 0;
    let retryTimer: number | undefined;
    let disposed = false;

    const safeFit = () => {
      // fit() on a hidden or zero-size element yields nonsense; skip it.
      if (host.offsetParent === null || host.clientWidth === 0) return;
      try {
        fitAddon.fit();
      } catch {
        // ignore
      }
    };

    const sendRaw = (payload: Uint8Array) => {
      if (socket && socket.readyState === WebSocket.OPEN) socket.send(payload);
    };
    const sendInput = (data: string) => {
      const bytes = encoder.encode(data);
      const payload = new Uint8Array(bytes.length + 1);
      payload[0] = INPUT.charCodeAt(0);
      payload.set(bytes, 1);
      sendRaw(payload);
    };
    const sendResize = () => {
      sendRaw(encoder.encode(RESIZE + JSON.stringify({ columns: term.cols, rows: term.rows })));
    };

    const api: Api = {
      link: { write: sendInput, focus: () => term.focus() },
      fit: safeFit,
      state: "connecting",
      detail: "",
    };
    apiRef.current = api;

    // Remember the state always; publish it only while this tab is the shown one.
    const report = (state: LinkState, detail = "") => {
      api.state = state;
      api.detail = detail;
      if (activeRef.current) setLinkState(state, detail);
    };
    if (active) setActiveLink(api.link);

    const connect = async () => {
      if (disposed) return;
      const urls = ttydUrls(settings.base, session, argsRef.current);
      report(retries ? "reconnecting" : "connecting", retries ? `attempt ${retries + 1} of ${MAX_RETRIES}` : "");
      let token = "";
      try {
        const r = await fetch(urls.token, { credentials: "include" });
        if (r.ok) token = ((await r.json()) as { token?: string }).token ?? "";
      } catch {
        // no token endpoint reachable; ttyd without -c accepts an empty token
      }
      if (disposed) return;
      const ws = new WebSocket(urls.ws, ["tty"]);
      ws.binaryType = "arraybuffer";
      socket = ws;
      ws.onopen = () => {
        retries = 0;
        safeFit();
        ws.send(encoder.encode(JSON.stringify({ AuthToken: token, columns: term.cols, rows: term.rows })));
        report("open");
        if (activeRef.current) term.focus();
      };
      ws.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
        const bytes = new Uint8Array(ev.data);
        if (!bytes.length) return;
        if (String.fromCharCode(bytes[0]) !== OUTPUT) return; // title and preference frames are ignored
        const body = bytes.subarray(1);
        term.write(body);
        if (activeRef.current) pushOutput(decoder.decode(body, { stream: true }));
      };
      ws.onerror = () => report("error", "connection failed");
      ws.onclose = (ev) => {
        if (disposed || socket !== ws) return;
        socket = null;
        if (retries >= MAX_RETRIES) {
          report("closed", ev.reason || `closed (${ev.code}); press Reconnect`);
          term.writeln("\r\n\x1b[33m[kubedrill] connection closed. Reconnect from the pane header.\x1b[0m");
          return;
        }
        const delay = Math.min(15_000, 1000 * 2 ** retries);
        retries += 1;
        report("reconnecting", `retrying in ${Math.round(delay / 1000)}s`);
        retryTimer = window.setTimeout(() => void connect(), delay);
      };
    };

    const onData = term.onData(sendInput);
    const onBinary = term.onBinary((d) => {
      const bytes = new Uint8Array(d.length + 1);
      bytes[0] = INPUT.charCodeAt(0);
      for (let i = 0; i < d.length; i++) bytes[i + 1] = d.charCodeAt(i) & 255;
      sendRaw(bytes);
    });
    const onResize = term.onResize(sendResize);

    const ro = new ResizeObserver(() => safeFit());
    ro.observe(host);
    void document.fonts.ready.then(() => {
      safeFit();
      void connect();
    });

    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      onData.dispose();
      onBinary.dispose();
      onResize.dispose();
      osc52.dispose();
      ro.disconnect();
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      apiRef.current = null;
      term.dispose();
    };
    // A new session, base URL, font size or Reconnect press rebuilds the terminal.
  }, [session, settings.base, settings.fontSize, generation]); // eslint-disable-line react-hooks/exhaustive-deps

  // The shown tab owns the bus: its link receives Run/Check commands and its state is the pill.
  useEffect(() => {
    if (!active) return;
    const api = apiRef.current;
    if (!api) return;
    setActiveLink(api.link);
    setLinkState(api.state, api.detail);
    api.fit();
    api.link.focus();
  }, [active, generation]);

  return <div ref={hostRef} className="term-host" style={{ display: active ? "block" : "none" }} />;
}
