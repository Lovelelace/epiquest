import { FEET_PER_CELL, gridDistance, METRES_PER_CELL } from "@epiquest/rules";
import type { GridPosition } from "@epiquest/schemas";
import { describePosition } from "./labels";

/** A measure on the map: its start, and its end once chosen. Only on this screen. */
export type Ruler = { from: GridPosition; to: GridPosition | null } | null;

/** A click on a cell: starts a measure, ends it, or starts a new one after a finished one. */
export function nextRuler(ruler: Ruler, cell: GridPosition): Ruler {
  if (ruler === null || ruler.to !== null) return { from: cell, to: null };
  return { from: ruler.from, to: cell };
}

/** "6 cells: 30 feet (9 m), from column 1, row 2 to column 7, row 4." */
export function describeRuler(ruler: Ruler): string {
  if (ruler === null) return "";
  if (ruler.to === null)
    return `Measuring from ${describePosition(ruler.from)}: click the end cell.`;
  const cells = gridDistance(ruler.from, ruler.to);
  const metres = (cells * METRES_PER_CELL).toLocaleString("en", { maximumFractionDigits: 1 });
  return `${cells} ${cells === 1 ? "cell" : "cells"}: ${cells * FEET_PER_CELL} feet (${metres} m), from ${describePosition(ruler.from)} to ${describePosition(ruler.to)}.`;
}
