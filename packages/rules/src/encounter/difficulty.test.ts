import { describe, expect, it } from "vitest";
import { encounterDifficulty, partyBudget } from "./difficulty.js";

describe("partyBudget", () => {
  it("multiplies the per-character budget by the party size", () => {
    expect(partyBudget({ size: 4, level: 1 })).toEqual({ low: 200, moderate: 300, high: 400 });
    expect(partyBudget({ size: 5, level: 20 })).toEqual({
      low: 32000,
      moderate: 66000,
      high: 110000,
    });
  });

  it("keeps the level between 1 and 20", () => {
    expect(partyBudget({ size: 1, level: 0 })).toEqual(partyBudget({ size: 1, level: 1 }));
    expect(partyBudget({ size: 1, level: 25 })).toEqual(partyBudget({ size: 1, level: 20 }));
  });
});

describe("encounterDifficulty", () => {
  const party = { size: 4, level: 1 }; // budgets 200, 300, 400

  it("gives the smallest budget the XP fits in", () => {
    expect(encounterDifficulty(50, party)).toBe("low");
    expect(encounterDifficulty(200, party)).toBe("low");
    expect(encounterDifficulty(250, party)).toBe("moderate");
    expect(encounterDifficulty(400, party)).toBe("high");
  });

  it("warns past the high budget", () => {
    expect(encounterDifficulty(450, party)).toBe("above-high");
  });
});
