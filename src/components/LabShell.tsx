import { useEffect, useRef, type ReactNode } from "react";
import { setLab, useLab } from "../lib/terminal";
import { LabPane } from "./LabPane";

/**
 * Split view: the task on the left, the terminal on the right, a draggable
 * divider between. Each side scrolls on its own so the timer and the shell
 * never leave the screen. When the lab is closed the children render as usual.
 */
export function LabShell({ children }: { children: ReactNode }) {
  const lab = useLab();
  const shellRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);

  // The task pane is its own scroll container, so a new route starts at its top.
  useEffect(() => {
    const onChange = () => leftRef.current?.scrollTo(0, 0);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  if (!lab.open) return <>{children}</>;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const shell = shellRef.current;
    if (!shell) return;
    e.preventDefault();
    const rect = shell.getBoundingClientRect();
    const divider = e.currentTarget;
    divider.setPointerCapture(e.pointerId);
    divider.classList.add("dragging");
    const move = (ev: PointerEvent) => setLab({ split: (ev.clientX - rect.left) / rect.width });
    const up = () => {
      divider.classList.remove("dragging");
      divider.removeEventListener("pointermove", move);
      divider.removeEventListener("pointerup", up);
      divider.removeEventListener("pointercancel", up);
    };
    divider.addEventListener("pointermove", move);
    divider.addEventListener("pointerup", up);
    divider.addEventListener("pointercancel", up);
  };

  const left = Math.round(lab.split * 1000) / 10;
  return (
    <div
      ref={shellRef}
      className={`lab-shell ${lab.focus ? "focus" : ""}`}
      style={lab.focus ? undefined : { gridTemplateColumns: `${left}% 8px 1fr` }}
    >
      <div ref={leftRef} className="lab-left">{children}</div>
      <div
        className="lab-divider"
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(lab.split * 100)}
        title="Drag to resize. Double-click to reset."
        onPointerDown={onPointerDown}
        onDoubleClick={() => setLab({ split: 0.44 })}
      />
      <div className="lab-right">
        <LabPane />
      </div>
    </div>
  );
}
