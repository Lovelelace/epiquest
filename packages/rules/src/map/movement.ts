import { wallBetween, wallKey, type GridCell, type GridSize, type WallEdge } from "./walls.js";

/** Feet per grid cell (5e). */
export const FEET_PER_CELL = 5;

/** The eight neighbors of a cell: four sides, then four corners. */
const STEPS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/**
 * Cells reachable from `from` within `maxCells` steps, with the number of steps to each (the cell
 * itself at 0). 5e base rules: every step costs one cell (5 ft), diagonals included. A step
 * never crosses a wall (ADR 0004); a diagonal step does not cut a corner either: it needs both
 * of its side steps free, so a wall touching the corner blocks it.
 */
export function reachableCells(
  walls: readonly WallEdge[],
  size: GridSize,
  from: GridCell,
  maxCells: number,
): Map<string, number> {
  const blocked = new Set(walls.map(wallKey));
  const costs = new Map<string, number>([[cellKey(from), 0]]);
  let frontier: GridCell[] = [from];
  for (let cost = 1; cost <= maxCells && frontier.length > 0; cost++) {
    const next: GridCell[] = [];
    for (const cell of frontier) {
      for (const [columnStep, rowStep] of STEPS) {
        const target = { column: cell.column + columnStep, row: cell.row + rowStep };
        if (!isInside(target, size) || costs.has(cellKey(target))) continue;
        if (!canStep(blocked, cell, target)) continue;
        costs.set(cellKey(target), cost);
        next.push(target);
      }
    }
    frontier = next;
  }
  return costs;
}

/**
 * Number of cells of the shortest move from `from` to `to` (see `reachableCells`), or `null` if
 * it takes more than `maxCells` or walls make it impossible.
 */
export function movementCost(
  walls: readonly WallEdge[],
  size: GridSize,
  from: GridCell,
  to: GridCell,
  maxCells: number,
): number | null {
  return reachableCells(walls, size, from, maxCells).get(cellKey(to)) ?? null;
}

/** Key of a cell in the maps returned here: `column:row`. */
export function cellKey(cell: GridCell): string {
  return `${cell.column}:${cell.row}`;
}

function canStep(blocked: ReadonlySet<string>, from: GridCell, to: GridCell): boolean {
  const isDiagonal = from.column !== to.column && from.row !== to.row;
  if (!isDiagonal) return !isWalled(blocked, from, to);
  // Both ways around the corner must be open: through the column, then through the row.
  const viaColumn = { column: to.column, row: from.row };
  const viaRow = { column: from.column, row: to.row };
  return (
    !isWalled(blocked, from, viaColumn) &&
    !isWalled(blocked, viaColumn, to) &&
    !isWalled(blocked, from, viaRow) &&
    !isWalled(blocked, viaRow, to)
  );
}

function isWalled(blocked: ReadonlySet<string>, first: GridCell, second: GridCell): boolean {
  const wall = wallBetween(first, second);
  return wall !== null && blocked.has(wallKey(wall));
}

function isInside(cell: GridCell, size: GridSize): boolean {
  return cell.column >= 0 && cell.row >= 0 && cell.column < size.columns && cell.row < size.rows;
}
