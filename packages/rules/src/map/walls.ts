/**
 * Murs d'une carte en grille carrée (ADR 0004). Un mur occupe le bord commun à deux cases
 * voisines : `vertical` est le bord gauche de la case (`column`, `row`), `horizontal` son bord
 * haut. Chaque bord a ainsi une seule écriture.
 */

/** Case de la grille, comptée à partir de 0 en haut à gauche. */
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

/** Côté d'une case. */
export type CellSide = "north" | "south" | "east" | "west";

export const CELL_SIDES: readonly CellSide[] = ["north", "south", "east", "west"];

/** Le bord `side` de la case `cell`, écrit dans sa forme unique. */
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
 * Vrai si le mur sépare deux cases de la carte. Un mur sur le pourtour (ou au-delà) est refusé :
 * le bord de la carte arrête déjà tout.
 */
export function isInteriorWall(wall: WallEdge, size: GridSize): boolean {
  if (wall.orientation === "vertical") {
    return wall.column >= 1 && wall.column < size.columns && wall.row >= 0 && wall.row < size.rows;
  }
  return wall.row >= 1 && wall.row < size.rows && wall.column >= 0 && wall.column < size.columns;
}

/** Les deux cases séparées par le mur : celle de gauche (ou du haut), puis l'autre. */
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

/** Clé texte unique d'un mur, pour les ensembles et les comparaisons. */
export function wallKey(wall: WallEdge): string {
  return `${wall.orientation === "vertical" ? "v" : "h"}:${wall.column}:${wall.row}`;
}

/** Le bord commun à deux cases voisines (haut, bas, gauche ou droite), ou `null`. */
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
 * Vrai si les murs empêchent d'aller de `from` à `to` (ADR 0004) :
 * - un pas vers une case voisine est bloqué par un mur sur leur bord commun ;
 * - un déplacement plus long est bloqué s'il n'existe aucun chemin de cases voisines qui ne
 *   traverse aucun mur.
 * Les cases sont supposées dans la carte : le contrôle des bornes revient à l'appelant.
 */
export function isMoveBlocked(
  walls: readonly WallEdge[],
  size: GridSize,
  from: GridCell,
  to: GridCell,
): boolean {
  if (from.column === to.column && from.row === to.row) return false;
  const blocked = new Set(walls.map(wallKey));
  const step = wallBetween(from, to);
  if (step !== null) return blocked.has(wallKey(step));
  return !isReachable(blocked, size, from, to);
}

/** Parcours en largeur des cases accessibles depuis `from`, sans traverser de mur. */
function isReachable(
  blocked: ReadonlySet<string>,
  size: GridSize,
  from: GridCell,
  to: GridCell,
): boolean {
  const visited = new Set<number>([indexOf(from, size)]);
  const queue: GridCell[] = [from];
  // Un indice de lecture plutôt que `shift()` : le parcours reste linéaire sur 100 × 100 cases.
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

function isInside(cell: GridCell, size: GridSize): boolean {
  return cell.column >= 0 && cell.column < size.columns && cell.row >= 0 && cell.row < size.rows;
}

function indexOf(cell: GridCell, size: GridSize): number {
  return cell.row * size.columns + cell.column;
}
