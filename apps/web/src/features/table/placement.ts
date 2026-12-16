import type { GridPosition, TableState } from "@epiquest/schemas";

/**
 * The `count` free cells nearest to `origin`, nearest first (rings around it, then row by row).
 * A cell is free when no token stands on it. Returns fewer cells if the map is full.
 */
export function freeCellsNear(
  state: Pick<TableState, "map" | "tokens">,
  origin: GridPosition,
  count: number,
): GridPosition[] {
  const taken = new Set(state.tokens.map((token) => key(token.position)));
  const cells: (GridPosition & { distance: number })[] = [];
  for (let row = 0; row < state.map.rows; row += 1) {
    for (let column = 0; column < state.map.columns; column += 1) {
      if (taken.has(key({ column, row }))) continue;
      const distance = Math.max(Math.abs(column - origin.column), Math.abs(row - origin.row));
      cells.push({ column, row, distance });
    }
  }
  return cells
    .sort((a, b) => a.distance - b.distance || a.row - b.row || a.column - b.column)
    .slice(0, count)
    .map(({ column, row }) => ({ column, row }));
}

/**
 * Names for `count` new tokens of the same monster, numbered after those already on the table:
 * with "Goblin 1" and "Goblin 2" placed, two more goblins are "Goblin 3" and "Goblin 4".
 */
export function numberedNames(base: string, existing: readonly string[], count: number): string[] {
  const pattern = new RegExp(`^${escape(base)} (\\d+)$`);
  const highest = existing.reduce((max, name) => {
    const match = pattern.exec(name);
    return match === null ? max : Math.max(max, Number(match[1]));
  }, 0);
  return Array.from({ length: count }, (_, index) => `${base} ${highest + index + 1}`);
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function key(position: GridPosition): string {
  return `${position.column}:${position.row}`;
}
