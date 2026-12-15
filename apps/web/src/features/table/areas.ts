import { areaCells, type AreaShape } from "@epiquest/rules";
import type { GridPosition, PlayerTemplate } from "@epiquest/schemas";
import { describePosition } from "./labels";

export const AREA_SHAPE_LABELS: Record<AreaShape, string> = {
  sphere: "Sphere",
  cone: "Cone",
  cube: "Cube",
  line: "Line",
};

/** An area drawn or being drawn: what the map needs to show it. */
export type MapArea = Omit<PlayerTemplate, "id"> & { id: string; isHidden?: boolean };

/** "20-foot sphere centered on column 5, row 4", "15-foot cone from column 1, row 2". */
export function describeArea(area: Omit<PlayerTemplate, "id" | "label">): string {
  const where =
    area.shape === "sphere"
      ? `centered on ${describePosition(area.origin)}`
      : `from ${describePosition(area.origin)} toward ${describePosition(area.toward)}`;
  return `${area.size}-foot ${area.shape} ${where}`;
}

/** The cells of an area on a map of this size. */
export function cellsOf(
  area: Omit<PlayerTemplate, "id" | "label">,
  map: { columns: number; rows: number },
): GridPosition[] {
  return areaCells(area, map.columns, map.rows);
}

/** The tokens standing in an area. */
export function tokensInArea<Token extends { position: GridPosition }>(
  area: Omit<PlayerTemplate, "id" | "label">,
  map: { columns: number; rows: number },
  tokens: readonly Token[],
): Token[] {
  const cells = new Set(cellsOf(area, map).map((cell) => `${cell.column},${cell.row}`));
  return tokens.filter((token) => cells.has(`${token.position.column},${token.position.row}`));
}
