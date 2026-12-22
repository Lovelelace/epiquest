import { FEET_PER_CELL, immobilizedBy, METRES_PER_CELL } from "@epiquest/rules";
import type { GridPosition, PlayerTableView, PlayerToken, TableToken } from "@epiquest/schemas";

/** Shared with the mobile app: see `packages/schemas/src/table-movement.ts`. */
export { describeDistance, reachableFrom, walkPermission } from "@epiquest/schemas";

/** Metres typed by the GM, as the feet the server counts: down to a whole cell (1.5 m). */
export function metresToFeet(metres: number): number {
  return Math.max(0, Math.floor(metres / METRES_PER_CELL + 1e-9)) * FEET_PER_CELL;
}

export function feetToMetres(feet: number): number {
  return (feet / FEET_PER_CELL) * METRES_PER_CELL;
}

/**
 * The GM's view of a token's movement: feet left (none while it cannot move) and, if so, why.
 * Matches what the server counts.
 */
export function gmMovement(token: TableToken): { left: number; stuck: string | null } {
  const stuck = immobilizedBy(token.conditions, token.hitPoints?.current ?? null);
  const left =
    stuck === null ? Math.max(0, token.speed + token.extraMovement - token.movementUsed) : 0;
  return { left, stuck };
}

/** The viewer's own token on a cell, if any. */
export function myTokenAt(view: PlayerTableView, cell: GridPosition): PlayerToken | undefined {
  return view.tokens.find(
    (token) =>
      token.isMine && token.position.column === cell.column && token.position.row === cell.row,
  );
}
