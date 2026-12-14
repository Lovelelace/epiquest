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
});

describe("nearestSide", () => {
  it("returns the side of the cell nearest to the click", () => {
    expect(nearestSide(0.5, 0.1)).toBe("north");
    expect(nearestSide(0.5, 0.9)).toBe("south");
    expect(nearestSide(0.1, 0.5)).toBe("west");
    expect(nearestSide(0.9, 0.5)).toBe("east");
  });
});
