import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { REROLL_ROLL } from "../test-fixtures";
import { RollResult } from "./RollResult";

afterEach(cleanup);

describe("RollResult", () => {
  it("dit en toutes lettres quels dés sont relancés ou écartés", () => {
    render(<RollResult roll={REROLL_ROLL} />);
    const dice = screen.getByRole("list", { name: "Dés du groupe 2d20" });
    expect(dice.textContent).toContain("15, relancé (premier résultat : 1)");
    expect(dice.textContent).toContain("(écarté)");
    expect(screen.getByText("2d20ro1kh1 [1→15, (9)] + 5 = 20")).toBeDefined();
  });
});
