import { describe, expect, it } from "vitest";
import { carryingStatus } from "./carrying.js";
import { speed } from "./speed.js";
import { CHAIN_MAIL } from "./test-helpers.js";

describe("carryingStatus", () => {
  it.each([
    [50, "none"],
    [51, "encumbered"],
    [100, "encumbered"],
    [101, "heavily-encumbered"],
    [150, "heavily-encumbered"],
    [151, "overloaded"],
  ] as const)("Strength 10 and %i pounds → %s", (weight, expected) => {
    expect(carryingStatus(10, weight)).toEqual({ weight, capacity: 150, encumbrance: expected });
  });

  it("rejects a negative weight", () => {
    expect(() => carryingStatus(10, -1)).toThrow(RangeError);
  });
});

describe("speed", () => {
  const input = { baseSpeed: 30, strength: 15, armor: null, encumbrance: "none" as const };

  it("keeps the species speed by default", () => {
    expect(speed(input)).toBe(30);
  });

  it("removes 10 feet in heavy armor without the required Strength", () => {
    expect(speed({ ...input, armor: CHAIN_MAIL, strength: 12 })).toBe(20);
    expect(speed({ ...input, armor: CHAIN_MAIL, strength: 13 })).toBe(30);
  });

  it("stacks heavy armor and encumbrance", () => {
    expect(speed({ ...input, armor: CHAIN_MAIL, strength: 12, encumbrance: "encumbered" })).toBe(
      10,
    );
    expect(speed({ ...input, encumbrance: "heavily-encumbered" })).toBe(10);
  });

  it("drops to 5 feet beyond carrying capacity", () => {
    expect(speed({ ...input, encumbrance: "overloaded" })).toBe(5);
  });

  it("does not go below 0", () => {
    expect(
      speed({
        ...input,
        baseSpeed: 25,
        armor: CHAIN_MAIL,
        strength: 8,
        encumbrance: "heavily-encumbered",
      }),
    ).toBe(0);
  });
});
