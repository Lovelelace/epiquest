import { describe, expect, it } from "vitest";
import {
  cellsAlongWall,
  isInteriorWall,
  isMoveBlocked,
  wallBetween,
  wallKey,
  wallOnSide,
  type WallEdge,
} from "./walls.js";

const SIZE = { columns: 5, rows: 4 };
const cell = (column: number, row: number) => ({ column, row });
const vertical = (column: number, row: number): WallEdge => ({
  orientation: "vertical",
  column,
  row,
});
const horizontal = (column: number, row: number): WallEdge => ({
  orientation: "horizontal",
  column,
  row,
});

describe("wallOnSide", () => {
  it("écrit chaque bord sous une seule forme, quelle que soit la case qui le regarde", () => {
    expect(wallOnSide(cell(1, 1), "east")).toEqual(wallOnSide(cell(2, 1), "west"));
    expect(wallOnSide(cell(1, 1), "south")).toEqual(wallOnSide(cell(1, 2), "north"));
  });

  it("place les murs verticaux à gauche et horizontaux en haut de la case", () => {
    expect(wallOnSide(cell(2, 3), "west")).toEqual(vertical(2, 3));
    expect(wallOnSide(cell(2, 3), "east")).toEqual(vertical(3, 3));
    expect(wallOnSide(cell(2, 3), "north")).toEqual(horizontal(2, 3));
    expect(wallOnSide(cell(2, 3), "south")).toEqual(horizontal(2, 4));
  });
});

describe("isInteriorWall", () => {
  it("accepte un mur entre deux cases de la carte", () => {
    expect(isInteriorWall(vertical(1, 0), SIZE)).toBe(true);
    expect(isInteriorWall(vertical(4, 3), SIZE)).toBe(true);
    expect(isInteriorWall(horizontal(0, 1), SIZE)).toBe(true);
    expect(isInteriorWall(horizontal(4, 3), SIZE)).toBe(true);
  });

  it("refuse un mur sur le pourtour de la carte", () => {
    expect(isInteriorWall(vertical(0, 1), SIZE)).toBe(false);
    expect(isInteriorWall(vertical(5, 1), SIZE)).toBe(false);
    expect(isInteriorWall(horizontal(1, 0), SIZE)).toBe(false);
    expect(isInteriorWall(horizontal(1, 4), SIZE)).toBe(false);
  });

  it("refuse un mur hors de la carte", () => {
    expect(isInteriorWall(vertical(2, 4), SIZE)).toBe(false);
    expect(isInteriorWall(horizontal(5, 2), SIZE)).toBe(false);
  });
});

describe("cellsAlongWall", () => {
  it("donne les deux cases séparées par un mur", () => {
    expect(cellsAlongWall(vertical(2, 1))).toEqual([cell(1, 1), cell(2, 1)]);
    expect(cellsAlongWall(horizontal(2, 1))).toEqual([cell(2, 0), cell(2, 1)]);
  });
});

describe("wallKey", () => {
  it("distingue l'orientation à position égale", () => {
    expect(wallKey(vertical(1, 1))).not.toBe(wallKey(horizontal(1, 1)));
  });
});

describe("wallBetween", () => {
  it("donne le bord commun à deux cases voisines", () => {
    expect(wallBetween(cell(1, 1), cell(2, 1))).toEqual(vertical(2, 1));
    expect(wallBetween(cell(2, 1), cell(1, 1))).toEqual(vertical(2, 1));
    expect(wallBetween(cell(1, 1), cell(1, 2))).toEqual(horizontal(1, 2));
    expect(wallBetween(cell(1, 2), cell(1, 1))).toEqual(horizontal(1, 2));
  });

  it("renvoie null pour des cases en diagonale, éloignées ou identiques", () => {
    expect(wallBetween(cell(1, 1), cell(2, 2))).toBeNull();
    expect(wallBetween(cell(1, 1), cell(3, 1))).toBeNull();
    expect(wallBetween(cell(1, 1), cell(1, 1))).toBeNull();
  });
});

describe("isMoveBlocked", () => {
  it("laisse passer un pas sans mur", () => {
    expect(isMoveBlocked([], SIZE, cell(1, 1), cell(2, 1))).toBe(false);
  });

  it("bloque un pas qui traverse un mur, dans les deux sens", () => {
    const walls = [vertical(2, 1)];
    expect(isMoveBlocked(walls, SIZE, cell(1, 1), cell(2, 1))).toBe(true);
    expect(isMoveBlocked(walls, SIZE, cell(2, 1), cell(1, 1))).toBe(true);
  });

  it("bloque un pas même si un détour existe : le jeton ne traverse pas le mur", () => {
    expect(isMoveBlocked([horizontal(1, 2)], SIZE, cell(1, 1), cell(1, 2))).toBe(true);
  });

  it("ne bloque pas un pas le long d'un mur", () => {
    expect(isMoveBlocked([vertical(2, 1)], SIZE, cell(1, 1), cell(1, 2))).toBe(false);
  });

  it("accepte un long déplacement qui peut contourner les murs", () => {
    const walls = [vertical(2, 0), vertical(2, 1), vertical(2, 2)];
    expect(isMoveBlocked(walls, SIZE, cell(0, 0), cell(4, 0))).toBe(false);
  });

  it("refuse un long déplacement vers une pièce fermée", () => {
    // Pièce fermée autour de la case (3, 1) : murs sur ses quatre côtés.
    const room = [vertical(3, 1), vertical(4, 1), horizontal(3, 1), horizontal(3, 2)];
    expect(isMoveBlocked(room, SIZE, cell(0, 0), cell(3, 1))).toBe(true);
    expect(isMoveBlocked(room, SIZE, cell(3, 1), cell(0, 3))).toBe(true);
  });

  it("refuse un long déplacement de l'autre côté d'un mur qui coupe la carte", () => {
    const wall = [0, 1, 2, 3].map((row) => vertical(2, row));
    expect(isMoveBlocked(wall, SIZE, cell(0, 0), cell(4, 3))).toBe(true);
  });

  it("ne bloque pas un jeton qui reste sur place", () => {
    expect(isMoveBlocked([vertical(2, 1)], SIZE, cell(1, 1), cell(1, 1))).toBe(false);
  });

  it("explore toute une carte de 100 × 100 avant de conclure qu'aucun chemin n'existe", () => {
    const large = { columns: 100, rows: 100 };
    // Chemin impossible : toute la carte est explorée avant de conclure.
    const fence = Array.from({ length: 100 }, (_, row) => vertical(99, row));
    expect(isMoveBlocked(fence, large, cell(0, 0), cell(99, 99))).toBe(true);
  });
});
