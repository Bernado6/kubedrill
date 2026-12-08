import { useRef, useState } from "react";
import { exportAttemptsJson, importAttemptsJson, useStoredAttempts } from "../lib/attempts";
import { downloadText } from "../lib/export";
import { todayIso } from "../lib/format";

/** Export / import of the localStorage attempts, so they can be committed. */
export function DataTools() {
  const stored = useStoredAttempts();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const r = importAttemptsJson(text, mode);
      setMessage(`Imported ${r.imported}, skipped ${r.skipped} duplicate${r.skipped === 1 ? "" : "s"}.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Import failed");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
      setConfirmReplace(false);
    }
  };

  const pick = () => {
    if (mode === "replace" && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    fileRef.current?.click();
  };

  return (
    <section className="panel data-tools">
      <div className="panel-head">
        <h2>Attempt data</h2>
        <span className="muted">{stored.length} logged in this browser</span>
      </div>
      <div className="inline wrap">
        <button
          type="button"
          className="btn"
          disabled={stored.length === 0}
          onClick={() => downloadText(`attempts-${todayIso()}.json`, exportAttemptsJson(), "application/json")}
        >
          Export JSON
        </button>
        <label className="inline">
          <select value={mode} onChange={(e) => { setMode(e.target.value as "merge" | "replace"); setConfirmReplace(false); }}>
            <option value="merge">Import: merge</option>
            <option value="replace">Import: replace all</option>
          </select>
        </label>
        <button type="button" className={`btn ${confirmReplace ? "btn-danger" : ""}`} onClick={pick}>
          {confirmReplace ? "Confirm replace and choose file" : "Import JSON"}
        </button>
        {confirmReplace && (
          <button type="button" className="btn btn-sm" onClick={() => setConfirmReplace(false)}>
            Cancel
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        {message && <span className="muted">{message}</span>}
      </div>
    </section>
  );
}
