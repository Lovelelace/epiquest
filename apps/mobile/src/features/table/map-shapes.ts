import type { GridPosition } from "@epiquest/schemas";

/**
 * Units of the drawing per cell. Not 1: Android draws letters badly at sizes under one unit.
 */
export const UNIT = 100;

/**
 * The cells still under fog, as one path: a rectangle per run of cells in a row. Thousands of
 * cells drawn one by one would make the map slow to move on a phone.
 */
export function fogPath(
  columns: number,
  rows: number,
  revealedCells: readonly GridPosition[],
): string {
  const revealed = new Set(revealedCells.map(({ column, row }) => row * columns + column));
  let path = "";
  for (let row = 0; row < rows; row += 1) {
    let start: number | null = null;
    for (let column = 0; column <= columns; column += 1) {
      const isFog = column < columns && !revealed.has(row * columns + column);
      if (isFog) start ??= column;
      else if (start !== null) {
        const width = (column - start) * UNIT;
        path += `M${start * UNIT} ${row * UNIT}h${width}v${UNIT}h${-width}z`;
        start = null;
      }
    }
  }
  return path;
}

/** The cells a token can walk to, as one path: a square inside each. Keys are `column:row`. */
export function cellsPath(cells: Iterable<string>): string {
  let path = "";
  for (const key of cells) {
    const [column, row] = key.split(":").map(Number) as [number, number];
    path += `M${column * UNIT + 6} ${row * UNIT + 6}h88v88h-88z`;
  }
  return path;
}

/** The lines between the cells, as one path. */
export function gridPath(columns: number, rows: number): string {
  let path = "";
  for (let column = 0; column <= columns; column += 1) {
    path += `M${column * UNIT} 0v${rows * UNIT}`;
  }
  for (let row = 0; row <= rows; row += 1) path += `M0 ${row * UNIT}h${columns * UNIT}`;
  return path;
}
