import type { GridCell } from "./walls.js";

/** Side of a grid cell: 5 feet, or 1.5 metres. */
export const FEET_PER_CELL = 5;
export const METRES_PER_CELL = 1.5;

/**
 * Distance between two cells, in cells, as the SRD counts movement on a grid: every step to a
 * neighboring cell, diagonals included, costs one cell (5 feet).
 */
export function gridDistance(from: GridCell, to: GridCell): number {
  return Math.max(Math.abs(to.column - from.column), Math.abs(to.row - from.row));
}
