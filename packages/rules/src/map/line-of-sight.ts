// Line of sight between cell centers, through walls and closed doors (ADR 0006).
import {
  isInside,
  isInteriorWall,
  isOpenDoor,
  type GridCell,
  type GridSize,
  type Wall,
} from "./walls.js";

// Flat arrays rather than text keys: 20 times faster (docs/measurements/line-of-sight.md).
interface Edges {
  columns: number;
  vertical: Uint8Array;
  horizontal: Uint8Array;
}

/** @throws RangeError if a cell is not on the map. */
export function hasLineOfSight(
  walls: readonly Wall[],
  size: GridSize,
  from: GridCell,
  to: GridCell,
): boolean {
  assertOnMap(from, size, "Viewer");
  assertOnMap(to, size, "Target");
  return isSightClear(blockingEdges(walls, size), from, to);
}

/** @throws RangeError if the viewer is not on the map. */
export function visibleCells(walls: readonly Wall[], size: GridSize, viewer: GridCell): GridCell[] {
  assertOnMap(viewer, size, "Viewer");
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

function assertOnMap(cell: GridCell, size: GridSize, role: string): void {
  if (!Number.isInteger(cell.column) || !Number.isInteger(cell.row) || !isInside(cell, size)) {
    throw new RangeError(
      `${role} is not a cell of the map: (${cell.column}, ${cell.row}) on ${size.columns} × ${size.rows}`,
    );
  }
}

function blockingEdges(walls: readonly Wall[], size: GridSize): Edges {
  const { columns, rows } = size;
  const edges: Edges = {
    columns,
    vertical: new Uint8Array((columns + 1) * rows),
    horizontal: new Uint8Array(columns * (rows + 1)),
  };
  for (const wall of walls) {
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
    const edgeColumn = columnStep > 0 ? column + 1 : column;
    const edgeRow = rowStep > 0 ? row + 1 : row;
    // < 0: next vertical edge first, > 0: next horizontal edge first, 0: through a corner.
    const decision = (1 + 2 * columns) * rowCount - (1 + 2 * rows) * columnCount;
    if (decision === 0) {
      const nextColumn = column + columnStep;
      const nextRow = row + rowStep;
      // Blocked only if both ways around the corner are closed.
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
