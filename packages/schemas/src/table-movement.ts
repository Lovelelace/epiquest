import {
  cellKey,
  FEET_PER_CELL,
  immobilizedBy,
  METRES_PER_CELL,
  reachableCells,
} from "@epiquest/rules";
import type { PlayerTableView, PlayerToken } from "./table.js";

/** "9 m (30 ft)": metres first, the feet of the rules beside them. */
export function describeDistance(feet: number): string {
  const metres = ((feet / FEET_PER_CELL) * METRES_PER_CELL).toLocaleString("en", {
    maximumFractionDigits: 1,
  });
  return `${metres} m (${feet} ft)`;
}

/** Whether the viewer may walk this token right now, or why not, in a sentence. */
export type WalkPermission = { ok: true } | { ok: false; reason: string };

export function walkPermission(view: PlayerTableView, token: PlayerToken): WalkPermission {
  if (!token.isMine || token.movement === null) {
    return { ok: false, reason: `${token.name} is not yours to move.` };
  }
  if (!view.playersMoveTokens) {
    return { ok: false, reason: "In this game, only the GM moves the tokens." };
  }
  const combat = view.combat;
  const isCombatant = combat?.combatants.some((combatant) => combatant.tokenId === token.id);
  if (combat !== null && combat.currentTokenId !== null && isCombatant === true) {
    if (combat.currentTokenId !== token.id) {
      return { ok: false, reason: `Wait for ${token.name}'s turn to move it.` };
    }
  }
  const health = token.health?.type === "exact" ? token.health.current : null;
  const stuck = immobilizedBy(token.conditions, health);
  if (stuck !== null) {
    return { ok: false, reason: `${token.name} cannot move: ${stuck}.` };
  }
  if (token.movement.left < FEET_PER_CELL) {
    return { ok: false, reason: `${token.name} has no movement left.` };
  }
  return { ok: true };
}

/**
 * Cells the token can walk to with its movement left, keyed `column:row` (`cellKey` of the
 * rules), without its own cell. Like the server, only through revealed cells, whose walls the
 * player sees: the answer is the same on both sides.
 */
export function reachableFrom(view: PlayerTableView, token: PlayerToken): Map<string, number> {
  const left = Math.floor((token.movement?.left ?? 0) / FEET_PER_CELL);
  const revealed = new Set(view.revealedCells.map(cellKey));
  const cells = reachableCells(view.map.walls, view.map, token.position, left, (cell) =>
    revealed.has(cellKey(cell)),
  );
  cells.delete(cellKey(token.position));
  return cells;
}
