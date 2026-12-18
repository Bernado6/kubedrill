import { useStoredAttempts } from "../lib/attempts";
import { hrefFor } from "../lib/router";
import { recurringKinds } from "../lib/traps";

/**
 * Pre-task reminder: the kinds of slip you have made before, each with its
 * rule. Generic habits only, never the solution to the task in front of you,
 * so it is safe to show before the clock starts.
 */
export function YourTraps({ limit = 4 }: { limit?: number }) {
  const stored = useStoredAttempts();
  const kinds = recurringKinds(stored).slice(0, limit);
  if (!kinds.length) return null;
  return (
    <section className="panel hi your-traps">
      <div className="panel-head">
        <p className="eyebrow">Your traps · read once before the clock</p>
        <a className="tiny" href={hrefFor({ name: "mistakes" })}>all mistakes</a>
      </div>
      <ul>
        {kinds.map((k) => (
          <li key={k.kind}>
            <strong>{k.label}</strong> <span className="muted tiny mono">×{k.hits}</span>
            <p>{k.rule}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
