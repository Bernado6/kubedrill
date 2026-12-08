import type { ReactNode } from "react";

interface Props {
  title: string;
  hint: string;
  open: boolean;
  onOpen: () => void;
  children: ReactNode;
}

/** Collapsed until clicked; never closes again for the life of the page. */
export function RevealPanel({ title, hint, open, onOpen, children }: Props) {
  return (
    <section className={`panel reveal ${open ? "open" : ""}`}>
      <div className="panel-head">
        <h2>{title}</h2>
        {!open && (
          <button type="button" className="btn" onClick={onOpen}>
            Reveal
          </button>
        )}
      </div>
      {open ? <div className="panel-body">{children}</div> : <p className="muted">{hint}</p>}
    </section>
  );
}
