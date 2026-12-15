import type { PlayerTableView } from "@epiquest/schemas";
import { describeCombat, orderedCombatants } from "../combat-labels";
import { describeHealth } from "../labels";
import { CombatOrder } from "./CombatOrder";

/** Combat as players see it: round, whose turn it is and the turn order, read-only. */
export function PlayerCombatPanel({ view }: { view: PlayerTableView }) {
  const health = new Map(view.tokens.map((token) => [token.id, token.health]));
  return (
    <section aria-labelledby="player-combat-title" className="space-y-3">
      <h2 id="player-combat-title" className="text-lg font-semibold">
        Combat
      </h2>
      <p className="font-medium">{describeCombat(view.combat, view.tokens)}</p>
      {view.combat === null ? null : (
        <CombatOrder
          combatants={orderedCombatants(view.combat, view.tokens)}
          details={(combatant) => (
            <p className="text-sm">{describeHealth(health.get(combatant.tokenId) ?? null)}</p>
          )}
        />
      )}
    </section>
  );
}
