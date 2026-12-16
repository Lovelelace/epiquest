/**
 * Line of sight on a square grid whose walls sit on cell edges (ADR 0006).
 *
 * A cell sees another one if the straight segment between their centers crosses no wall. The
 * walk follows the cells the segment goes through, edge by edge, in integers only: no rounding
 * error. When the segment goes exactly through a grid corner, it is stopped only if both ways
 * around that corner are closed: a wall that merely ends on the corner does not hide anything,
 * but two walls meeting there (in a straight line or an angle) do.
 *
 * An open door stops nothing (`isOpenDoor`). The result is symmetric: A sees B if and only if B
 * sees A.
 */
import {
  isInside,
  isInteriorWall,
  isOpenDoor,
  type GridCell,
  type GridSize,
  type Wall,
} from "./walls.js";

/**
 * Blocking edges in two flat arrays, read by index while walking: building a text key at every
 * step made a 100 × 100 map about 20 times slower (docs/measurements/line-of-sight.md).
 */
interface Edges {
  columns: number;
  /** Vertical edge on the left of (column, row): index `row * (columns + 1) + column`. */
  vertical: Uint8Array;
  /** Horizontal edge on top of (column, row): index `row * columns + column`. */
  horizontal: Uint8Array;
}

/**
 * True if `to` can be seen from `from`.
 *
 * @throws RangeError if a cell is not on the map.
 */
export function hasLineOfSight(
  walls: readonly Wall[],
  size: GridSize,
  from: GridCell,
  to: GridCell,
): boolean {
  assertInside(from, size, "Viewer");
  assertInside(to, size, "Target");
  return isSightClear(blockingEdges(walls, size), from, to);
}

/**
 * Every cell of the map that can be seen from `viewer`, the viewer's own cell included, row by
 * row from the top left.
 *
 * @throws RangeError if the viewer is not on the map.
 */
export function visibleCells(walls: readonly Wall[], size: GridSize, viewer: GridCell): GridCell[] {
  assertInside(viewer, size, "Viewer");
  const edges = blockingEdges(walls, size);
  const cells: GridCell[] = [];
  for (let row = 0; row < size.rows; row++) {
    for (let column = 0; column < size.columns; column++) {
      const cell = { column, row };
      if (isSightClear(edges, viewer, cell)) cells.push(cell);
    }
  }
  return cells;
}

function assertInside(cell: GridCell, size: GridSize, role: string): void {
  if (!isInside(cell, size)) {
    throw new RangeError(
      `${role} outside the map: (${cell.column}, ${cell.row}) on ${size.columns} × ${size.rows}`,
    );
  }
}

/** Walls that stop sight (every wall but open doors), on the map's inner edges. */
function blockingEdges(walls: readonly Wall[], size: GridSize): Edges {
  const { columns, rows } = size;
  const edges: Edges = {
    columns,
    vertical: new Uint8Array((columns + 1) * rows),
    horizontal: new Uint8Array(columns * (rows + 1)),
  };
  for (const wall of walls) {
    // A wall on the border stops nothing more than the map edge: it is left out.
    if (isOpenDoor(wall) || !isInteriorWall(wall, size)) continue;
    if (wall.orientation === "vertical") {
      edges.vertical[wall.row * (columns + 1) + wall.column] = 1;
    } else {
      edges.horizontal[wall.row * columns + wall.column] = 1;
    }
  }
  return edges;
}

function isSightClear(edges: Edges, from: GridCell, to: GridCell): boolean {
  const { columns: width, vertical, horizontal } = edges;
  // Vertical edge at `edgeColumn` on row `row`, horizontal edge at `edgeRow` in column `column`.
  const isVerticalWall = (edgeColumn: number, row: number) =>
    vertical[row * (width + 1) + edgeColumn] === 1;
  const isHorizontalWall = (column: number, edgeRow: number) =>
    horizontal[edgeRow * width + column] === 1;

  const columnCount = Math.abs(to.column - from.column);
  const rowCount = Math.abs(to.row - from.row);
  const columnStep = Math.sign(to.column - from.column);
  const rowStep = Math.sign(to.row - from.row);
  let column = from.column;
  let row = from.row;
  let columns = 0;
  let rows = 0;
  while (columns < columnCount || rows < rowCount) {
    // Edges the segment can cross next: the vertical one toward the next column, the horizontal
    // one toward the next row.
    const edgeColumn = columnStep > 0 ? column + 1 : column;
    const edgeRow = rowStep > 0 ? row + 1 : row;
    // Which edge the segment crosses first: the vertical one (< 0), the horizontal one (> 0) or
    // both at once, through a corner (0). Both sides are scaled to stay in integers.
    const decision = (1 + 2 * columns) * rowCount - (1 + 2 * rows) * columnCount;
    if (decision === 0) {
      const nextColumn = column + columnStep;
      const nextRow = row + rowStep;
      const isSidewaysClosed =
        isVerticalWall(edgeColumn, row) || isHorizontalWall(nextColumn, edgeRow);
      const isUpOrDownClosed =
        isHorizontalWall(column, edgeRow) || isVerticalWall(edgeColumn, nextRow);
      if (isSidewaysClosed && isUpOrDownClosed) return false;
      column = nextColumn;
      row = nextRow;
      columns++;
      rows++;
    } else if (decision < 0) {
      if (isVerticalWall(edgeColumn, row)) return false;
      column += columnStep;
      columns++;
    } else {
      if (isHorizontalWall(column, edgeRow)) return false;
      row += rowStep;
      rows++;
    }
  }
  return true;
}
