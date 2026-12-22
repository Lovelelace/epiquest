import type { PlayerTableView } from "@epiquest/schemas";
import { describeCombat, orderedCombatants } from "../combat-labels";
import { describeConditions, describeHealth } from "../labels";
import { CombatOrder } from "./CombatOrder";

/** Combat as players see it: round, whose turn it is and the turn order, read-only. */
export function PlayerCombatPanel({ view }: { view: PlayerTableView }) {
  const tokens = new Map(view.tokens.map((token) => [token.id, token]));
  return (
    <section aria-labelledby="player-combat-title" className="space-y-3">
      <h2 id="player-combat-title" className="font-display text-lg font-bold text-parchment-50">
        Combat
      </h2>
      <p className="font-medium">{describeCombat(view.combat, view.tokens)}</p>
      {view.combat === null ? null : (
        <CombatOrder
          combatants={orderedCombatants(view.combat, view.tokens)}
          details={(combatant) => (
            <p className="text-sm">
              {describeHealth(tokens.get(combatant.tokenId)?.health ?? null)}
              {tokens.get(combatant.tokenId)?.conditions.length
                ? ` · ${describeConditions(tokens.get(combatant.tokenId)!.conditions)}`
                : ""}
            </p>
          )}
        />
      )}
    </section>
  );
}
