import { visibleCells } from "@epiquest/rules";
import type { GridPosition, TableState, TableToken } from "@epiquest/schemas";

/**
 * Automatic fog: adds what the characters see to the revealed cells; explored cells stay
 * revealed. Recomputed only when the sight can have changed (ADR 0006 gives the cost).
 */
export function revealSight(previous: TableState, next: TableState): TableState {
  if (next.fogMode !== "automatic") return next;
  if (!sightMayHaveChanged(previous, next)) return next;
  const revealed = new Set(next.revealedCells.map(cellKey));
  const added: GridPosition[] = [];
  for (const viewer of viewersOf(next)) {
    for (const cell of visibleCells(next.map.walls, next.map, viewer)) {
      const key = cellKey(cell);
      if (revealed.has(key)) continue;
      revealed.add(key);
      added.push(cell);
    }
  }
  if (added.length === 0) return next;
  return { ...next, revealedCells: [...next.revealedCells, ...added] };
}

function sightMayHaveChanged(previous: TableState, next: TableState): boolean {
  return (
    previous.fogMode !== next.fogMode ||
    previous.map !== next.map ||
    viewersKey(previous) !== viewersKey(next)
  );
}

function viewersOf(state: TableState): GridPosition[] {
  return state.tokens
    .filter((token) => isViewer(token) && isOnMap(token.position, state))
    .map((token) => token.position);
}

function isViewer(token: TableToken): boolean {
  return token.kind === "character" && token.isVisibleToPlayers;
}

function isOnMap(cell: GridPosition, state: TableState): boolean {
  return cell.column < state.map.columns && cell.row < state.map.rows;
}

function viewersKey(state: TableState): string {
  return viewersOf(state).map(cellKey).sort().join(" ");
}

function cellKey(cell: GridPosition): string {
  return `${cell.column}:${cell.row}`;
}
