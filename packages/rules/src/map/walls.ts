/**
 * Walls of a square-grid map (ADR 0004). A wall sits on the shared edge of two neighboring
 * cells: `vertical` is the left edge of the cell (`column`, `row`), `horizontal` its top edge.
 * Each edge thus has a single representation.
 */

/** Grid cell, counted from 0 at the top left. */
export interface GridCell {
  column: number;
  row: number;
}

export interface GridSize {
  columns: number;
  rows: number;
}

export type WallOrientation = "horizontal" | "vertical";

export interface WallEdge {
  orientation: WallOrientation;
  column: number;
  row: number;
}

/** A door in a wall: closed, it stops like a wall; open, it stops neither movement nor sight. */
export interface Door {
  isOpen: boolean;
}

/** A wall on the map, possibly with a door (ADR 0004). */
export interface Wall extends WallEdge {
  door?: Door | undefined;
}

/** True if the wall is an open door: it then stops neither movement nor sight. */
export function isOpenDoor(wall: Wall): boolean {
  return wall.door?.isOpen === true;
}

/** Keys (`wallKey`) of the walls that stop movement and sight: every wall but open doors. */
export function blockingWallKeys(walls: readonly Wall[]): Set<string> {
  const keys = new Set<string>();
  for (const wall of walls) {
    if (!isOpenDoor(wall)) keys.add(wallKey(wall));
  }
  return keys;
}

/** Side of a cell. */
export type CellSide = "north" | "south" | "east" | "west";

export const CELL_SIDES: readonly CellSide[] = ["north", "south", "east", "west"];

/** The `side` edge of the cell `cell`, written in its unique form. */
export function wallOnSide(cell: GridCell, side: CellSide): WallEdge {
  switch (side) {
    case "north":
      return { orientation: "horizontal", column: cell.column, row: cell.row };
    case "south":
      return { orientation: "horizontal", column: cell.column, row: cell.row + 1 };
    case "west":
      return { orientation: "vertical", column: cell.column, row: cell.row };
    case "east":
      return { orientation: "vertical", column: cell.column + 1, row: cell.row };
  }
}

/**
 * True if the wall separates two cells of the map. A wall on the border (or beyond) is rejected:
 * the map edge already stops everything.
 */
export function isInteriorWall(wall: WallEdge, size: GridSize): boolean {
  if (wall.orientation === "vertical") {
    return wall.column >= 1 && wall.column < size.columns && wall.row >= 0 && wall.row < size.rows;
  }
  return wall.row >= 1 && wall.row < size.rows && wall.column >= 0 && wall.column < size.columns;
}

/** The two cells separated by the wall: the left (or top) one, then the other. */
export function cellsAlongWall(wall: WallEdge): [GridCell, GridCell] {
  if (wall.orientation === "vertical") {
    return [
      { column: wall.column - 1, row: wall.row },
      { column: wall.column, row: wall.row },
    ];
  }
  return [
    { column: wall.column, row: wall.row - 1 },
    { column: wall.column, row: wall.row },
  ];
}

/** Unique text key of a wall, for sets and comparisons. */
export function wallKey(wall: WallEdge): string {
  return `${wall.orientation === "vertical" ? "v" : "h"}:${wall.column}:${wall.row}`;
}

/** The shared edge of two neighboring cells (top, bottom, left or right), or `null`. */
export function wallBetween(first: GridCell, second: GridCell): WallEdge | null {
  const columnStep = second.column - first.column;
  const rowStep = second.row - first.row;
  if (Math.abs(columnStep) + Math.abs(rowStep) !== 1) return null;
  if (columnStep === 1) return wallOnSide(first, "east");
  if (columnStep === -1) return wallOnSide(first, "west");
  if (rowStep === 1) return wallOnSide(first, "south");
  return wallOnSide(first, "north");
}

/**
 * True if walls prevent moving from `from` to `to` (ADR 0004):
 * - a step to a neighboring cell is blocked by a wall on their shared edge;
 * - a longer move is blocked if there is no path of neighboring cells that crosses no wall.
 * An open door lets the token through. Cells are assumed to be inside the map: bounds checking
 * is the caller's job.
 */
export function isMoveBlocked(
  walls: readonly Wall[],
  size: GridSize,
  from: GridCell,
  to: GridCell,
): boolean {
  if (from.column === to.column && from.row === to.row) return false;
  const blocked = blockingWallKeys(walls);
  const step = wallBetween(from, to);
  if (step !== null) return blocked.has(wallKey(step));
  return !isReachable(blocked, size, from, to);
}

/** Breadth-first search of the cells reachable from `from`, without crossing a wall. */
function isReachable(
  blocked: ReadonlySet<string>,
  size: GridSize,
  from: GridCell,
  to: GridCell,
): boolean {
  const visited = new Set<number>([indexOf(from, size)]);
  const queue: GridCell[] = [from];
  // A read index rather than `shift()`: the search stays linear on 100 × 100 cells.
  for (let head = 0; head < queue.length; head++) {
    const next = queue[head]!;
    for (const side of CELL_SIDES) {
      const neighbour = neighbourOf(next, side);
      if (!isInside(neighbour, size) || blocked.has(wallKey(wallOnSide(next, side)))) continue;
      if (neighbour.column === to.column && neighbour.row === to.row) return true;
      const index = indexOf(neighbour, size);
      if (visited.has(index)) continue;
      visited.add(index);
      queue.push(neighbour);
    }
  }
  return false;
}

function neighbourOf(cell: GridCell, side: CellSide): GridCell {
  switch (side) {
    case "north":
      return { column: cell.column, row: cell.row - 1 };
    case "south":
      return { column: cell.column, row: cell.row + 1 };
    case "west":
      return { column: cell.column - 1, row: cell.row };
    case "east":
      return { column: cell.column + 1, row: cell.row };
  }
}

/** True if the cell is on the map. */
export function isInside(cell: GridCell, size: GridSize): boolean {
  return cell.column >= 0 && cell.column < size.columns && cell.row >= 0 && cell.row < size.rows;
}

function indexOf(cell: GridCell, size: GridSize): number {
  return cell.row * size.columns + cell.column;
}
