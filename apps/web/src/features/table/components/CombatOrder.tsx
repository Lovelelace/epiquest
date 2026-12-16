import type { ReactNode } from "react";
import type { OrderedCombatant } from "../combat-labels";

/**
 * Turn order as an ordered list: the acting combatant is marked in text, not only by color
 * (A11Y-13), and with `aria-current`.
 */
export function CombatOrder({
  combatants,
  details,
}: {
  combatants: readonly OrderedCombatant[];
  /** Extra content for each row: health, GM controls… */
  details?: (combatant: OrderedCombatant) => ReactNode;
}) {
  if (combatants.length === 0) return <p>No combatants yet.</p>;
  return (
    <ol aria-label="Turn order" className="space-y-2">
      {combatants.map((combatant) => (
        <li
          key={combatant.tokenId}
          aria-current={combatant.isActing ? "true" : undefined}
          className={`rounded border-2 p-2 ${combatant.isActing ? "border-gold-400 bg-tavern-750" : "border-tavern-700"}`}
        >
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-semibold">
              {combatant.isActing ? "▶ " : ""}
              {combatant.name}
            </span>
            <span>Initiative {combatant.initiative ?? "not rolled"}</span>
            {combatant.isActing ? (
              <span className="font-semibold text-gold-300">Acting</span>
            ) : null}
          </p>
          {details?.(combatant)}
        </li>
      ))}
    </ol>
  );
}
