import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { vitalityOf } from "../labels";
import { playerView } from "../test-fixtures";
import { TableMap } from "./TableMap";

afterEach(cleanup);

describe("health bars", () => {
  it("turns hit points or a status into the share left", () => {
    expect(vitalityOf({ current: 3, maximum: 12 })).toBe(0.25);
    expect(vitalityOf({ type: "exact", current: 12, maximum: 12 })).toBe(1);
    expect(vitalityOf({ type: "approximate", status: "bloodied" })).toBe(0.4);
    expect(vitalityOf(null)).toBeNull();
  });

  it("draws a bar sized and colored by the hit points left, and a cross at 0", () => {
    const [lyra, goblin] = playerView.tokens;
    render(
      <TableMap
        map={playerView.map}
        revealedCells={playerView.revealedCells}
        tokens={[
          { ...lyra!, vitality: 0.25 },
          { ...goblin!, vitality: 0 },
        ]}
        fog="opaque"
      />,
    );
    const bar = screen.getByTestId(`health-${lyra!.id}`);
    expect(bar.style.width).toBe("25%");
    expect(bar.className).toContain("bg-health-low");
    expect(screen.getByTestId(`down-${goblin!.id}`)).toBeDefined();
    expect(screen.queryByTestId(`health-${goblin!.id}`)).toBeNull();
  });
});
