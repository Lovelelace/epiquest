import { cellKey, FEET_PER_CELL, METRES_PER_CELL, reachableCells } from "@epiquest/rules";
import type { GridPosition, PlayerTableView, PlayerToken } from "@epiquest/schemas";

/** "9 m (30 ft)": metres first, the feet of the rules beside them. */
export function describeDistance(feet: number): string {
  const metres = ((feet / FEET_PER_CELL) * METRES_PER_CELL).toLocaleString("en", {
    maximumFractionDigits: 1,
  });
  return `${metres} m (${feet} ft)`;
}

/** Metres typed by the GM, as the feet the server counts: down to a whole cell (1.5 m). */
export function metresToFeet(metres: number): number {
  return Math.max(0, Math.floor(metres / METRES_PER_CELL + 1e-9)) * FEET_PER_CELL;
}

export function feetToMetres(feet: number): number {
  return (feet / FEET_PER_CELL) * METRES_PER_CELL;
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
  if (token.movement.left < FEET_PER_CELL) {
    return { ok: false, reason: `${token.name} has no movement left.` };
  }
  return { ok: true };
}

/**
 * Cells the token can walk to with its movement left, keyed `column:row` (`cellKey` of the
 * rules), without its own cell. From the walls the player sees: the server, which knows them all,
 * has the last word.
 */
export function reachableFrom(view: PlayerTableView, token: PlayerToken): Map<string, number> {
  const left = Math.floor((token.movement?.left ?? 0) / FEET_PER_CELL);
  const cells = reachableCells(view.map.walls, view.map, token.position, left);
  cells.delete(cellKey(token.position));
  return cells;
}

/** The viewer's own token on a cell, if any. */
export function myTokenAt(view: PlayerTableView, cell: GridPosition): PlayerToken | undefined {
  return view.tokens.find(
    (token) =>
      token.isMine && token.position.column === cell.column && token.position.row === cell.row,
  );
}
