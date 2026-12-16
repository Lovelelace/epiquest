import { initiativeOrder } from "@epiquest/rules";
import type { Combatant, PlayerCombat, TableCombat } from "@epiquest/schemas";

/** A combatant with its token's name, in turn order. */
export interface OrderedCombatant extends Combatant {
  name: string;
  isActing: boolean;
}

/** The combatants in turn order, with the names of their tokens. */
export function orderedCombatants(
  combat: TableCombat | PlayerCombat,
  tokens: readonly { id: string; name: string }[],
): OrderedCombatant[] {
  const names = new Map(tokens.map((token) => [token.id, token.name]));
  return initiativeOrder(combat.combatants).map((combatant) => ({
    ...combatant,
    name: names.get(combatant.tokenId) ?? "Unknown token",
    isActing: combatant.tokenId === combat.currentTokenId,
  }));
}

/** One line saying where the combat stands: "Round 2: Lyra's turn." */
export function describeCombat(
  combat: TableCombat | PlayerCombat | null,
  tokens: readonly { id: string; name: string }[],
): string {
  if (combat === null) return "No combat.";
  if (combat.round === 0) return "Combat being prepared: initiative not rolled yet.";
  const acting = orderedCombatants(combat, tokens).find((combatant) => combatant.isActing);
  return acting === undefined
    ? `Round ${combat.round}: a hidden creature is acting.`
    : `Round ${combat.round}: ${acting.name}'s turn.`;
}
