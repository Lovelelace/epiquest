import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { playerView } from "../test-fixtures";
import { nearestSide, TableMap } from "./TableMap";

afterEach(cleanup);

describe("TableMap", () => {
  it("dessine chaque mur sur le bord de la case qui le porte", () => {
    render(
      <TableMap
        map={playerView.map}
        revealedCells={playerView.revealedCells}
        tokens={[]}
        fog="opaque"
      />,
    );
    // Mur vertical (1, 0) : bord gauche de la case colonne 2, ligne 1.
    expect(screen.getByTestId("wall-v-1-0")).toBeDefined();
    expect(screen.queryByTestId("wall-h-1-0")).toBeNull();
  });
});

describe("nearestSide", () => {
  it("donne le côté de la case le plus proche du clic", () => {
    expect(nearestSide(0.5, 0.1)).toBe("north");
    expect(nearestSide(0.5, 0.9)).toBe("south");
    expect(nearestSide(0.1, 0.5)).toBe("west");
    expect(nearestSide(0.9, 0.5)).toBe("east");
  });
});
