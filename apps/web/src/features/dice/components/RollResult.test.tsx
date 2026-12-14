import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { REROLL_ROLL } from "../test-fixtures";
import { RollResult } from "./RollResult";

afterEach(cleanup);

describe("RollResult", () => {
  it("spells out which dice were rerolled or dropped", () => {
    render(<RollResult roll={REROLL_ROLL} />);
    const dice = screen.getByRole("list", { name: "Dice in group 2d20" });
    expect(dice.textContent).toContain("15, rerolled (first result: 1)");
    expect(dice.textContent).toContain("(dropped)");
    expect(screen.getByText("2d20ro1kh1 [1→15, (9)] + 5 = 20")).toBeDefined();
  });
});
