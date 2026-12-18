import type { Question } from "../schema";
import { mistakesOf } from "../lib/mistakes";
import { KindTag } from "./TrapList";

interface Props {
  question: Question;
  ticked: string[];
  onChange: (keys: string[]) => void;
}

/**
 * "Which traps did you hit?" The question's common mistakes as checkboxes.
 * Saved with the attempt so the Mistakes page can count the pattern.
 */
export function TrapChecklist({ question, ticked, onChange }: Props) {
  const traps = mistakesOf(question);
  if (!traps.length) return null;
  const toggle = (key: string, on: boolean) =>
    onChange(on ? [...ticked, key] : ticked.filter((k) => k !== key));
  return (
    <div className="trap-checklist">
      {traps.map((t) => (
        <label key={t.key} className={`trap-check ${ticked.includes(t.key) ? "on" : ""}`}>
          <input type="checkbox" checked={ticked.includes(t.key)} onChange={(e) => toggle(t.key, e.target.checked)} />
          <span>
            {t.text} <KindTag kind={t.kind} guessed={t.guessed} />
          </span>
        </label>
      ))}
    </div>
  );
}
