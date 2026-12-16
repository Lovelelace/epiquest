import { FEET_PER_CELL } from "./distance.js";
import type { GridCell } from "./walls.js";

/** Area shapes from the SRD's areas of effect, flat on the map (a cylinder is a sphere seen from above). */
export const AREA_SHAPES = ["sphere", "cone", "cube", "line"] as const;
export type AreaShape = (typeof AREA_SHAPES)[number];

/**
 * An area of effect on the grid. `origin` is the cell it starts from (the caster's cell for a
 * cone or a line, the center of a sphere); `toward` gives the direction of a cone, cube or line.
 * `size` is in feet: radius of a sphere, length of a cone or line, side of a cube.
 */
export interface Area {
  shape: AreaShape;
  origin: GridCell;
  toward: GridCell;
  size: number;
  /** Width of a line, in feet (5 by default). */
  width?: number;
}

const EPSILON = 1e-9;
/** A cone's width equals its distance from the origin: half-angle atan(1/2). */
const CONE_HALF_TANGENT = 0.5;

/**
 * Cells an area touches: those whose center lies inside it, a common way to read areas on a
 * grid. Cells are measured from cell center to cell center; the origin cell of a cone, a cube or
 * a line is not part of it, like the caster.
 */
export function areaCells(area: Area, columns: number, rows: number): GridCell[] {
  const size = area.size / FEET_PER_CELL;
  const dx = area.toward.column - area.origin.column;
  const dy = area.toward.row - area.origin.row;
  const length = Math.hypot(dx, dy);
  // No direction (target on the origin): east, so the area still shows.
  const ux = length === 0 ? 1 : dx / length;
  const uy = length === 0 ? 0 : dy / length;
  const halfWidth = (area.width ?? FEET_PER_CELL) / FEET_PER_CELL / 2;

  const cells: GridCell[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const px = column - area.origin.column;
      const py = row - area.origin.row;
      if (isInside(area.shape, px, py, ux, uy, size, halfWidth)) cells.push({ column, row });
    }
  }
  return cells;
}

function isInside(
  shape: AreaShape,
  px: number,
  py: number,
  ux: number,
  uy: number,
  size: number,
  halfWidth: number,
): boolean {
  if (shape === "sphere") return Math.hypot(px, py) <= size + EPSILON;
  // Along the direction, and across it.
  const along = px * ux + py * uy;
  const across = Math.abs(-px * uy + py * ux);
  if (along <= EPSILON || along > size + EPSILON) return false;
  switch (shape) {
    case "cone":
      return across <= along * CONE_HALF_TANGENT + EPSILON;
    case "cube":
      return across <= size / 2 + EPSILON;
    case "line":
      return across <= halfWidth + EPSILON;
  }
}
