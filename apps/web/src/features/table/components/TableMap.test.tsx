import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { playerView } from "../test-fixtures";
import { nearestSide, TableMap } from "./TableMap";

afterEach(cleanup);

describe("TableMap", () => {
  it("draws each wall on the edge of the cell that carries it", () => {
    render(
      <TableMap
        map={playerView.map}
        revealedCells={playerView.revealedCells}
        tokens={[]}
        fog="opaque"
      />,
    );
    // Vertical wall (1, 0): left edge of the cell at column 2, row 1.
    expect(screen.getByTestId("wall-v-1-0")).toBeDefined();
    expect(screen.queryByTestId("wall-h-1-0")).toBeNull();
  });

  it("stretches the map's picture over the grid, and keeps unrevealed cells dark", () => {
    render(
      <TableMap
        map={playerView.map}
        revealedCells={[{ column: 0, row: 0 }]}
        tokens={[]}
        fog="opaque"
        backgroundUrl="http://api.test/background.webp"
      />,
    );
    const grid = screen.getByTestId("map-grid");
    expect(grid.style.backgroundImage).toContain("http://api.test/background.webp");
    expect(grid.style.backgroundSize).toBe("100% 100%");
    const [revealed, hidden] = grid.children;
    expect(revealed?.className).toContain("bg-transparent");
    expect(hidden?.className).toContain("bg-tavern-night");
  });

  it("tells closed doors, open doors and plain walls apart", () => {
    const walls = [
      { orientation: "vertical", column: 1, row: 0 },
      { orientation: "vertical", column: 2, row: 0, door: { isOpen: false } },
      { orientation: "horizontal", column: 0, row: 1, door: { isOpen: true } },
    ] as const;
    render(
      <TableMap
        map={{ ...playerView.map, walls: [...walls] }}
        revealedCells={playerView.revealedCells}
        tokens={[]}
        fog="opaque"
      />,
    );
    expect(screen.getByTestId("wall-v-1-0").dataset.door).toBeUndefined();
    expect(screen.getByTestId("wall-v-2-0").dataset.door).toBe("closed");
    expect(screen.getByTestId("wall-h-0-1").dataset.door).toBe("open");
  });
});

describe("nearestSide", () => {
  it("returns the side of the cell nearest to the click", () => {
    expect(nearestSide(0.5, 0.1)).toBe("north");
    expect(nearestSide(0.5, 0.9)).toBe("south");
    expect(nearestSide(0.1, 0.5)).toBe("west");
    expect(nearestSide(0.9, 0.5)).toBe("east");
  });
});
