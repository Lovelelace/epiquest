import { describe, expect, it } from "vitest";
import {
  diceRollRequestSchema,
  diceRollsQuerySchema,
  MAX_DICE_ROLLS_PAGE,
  MAX_ROLL_LABEL_LENGTH,
} from "./dice-rolls.js";

describe("diceRollRequestSchema", () => {
  it("accepte une expression seule ou avec un libellé", () => {
    expect(diceRollRequestSchema.parse({ expression: "2d6+3" })).toEqual({ expression: "2d6+3" });
    expect(diceRollRequestSchema.parse({ expression: "1d20", label: "  Attaque " })).toEqual({
      expression: "1d20",
      label: "Attaque",
    });
  });

  it.each([
    { expression: "" },
    { expression: "1".repeat(201) },
    { expression: 12 },
    { expression: "1d20", label: "" },
    { expression: "1d20", label: "x".repeat(MAX_ROLL_LABEL_LENGTH + 1) },
  ])("refuse %j", (request) => {
    expect(diceRollRequestSchema.safeParse(request).success).toBe(false);
  });
});

describe("diceRollsQuerySchema", () => {
  it("donne 20 jets par défaut et lit le nombre depuis la requête", () => {
    expect(diceRollsQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(diceRollsQuerySchema.parse({ limit: "5" })).toEqual({ limit: 5 });
  });

  it.each(["0", "-1", "2.5", "abc", String(MAX_DICE_ROLLS_PAGE + 1)])(
    "refuse limit=%s",
    (limit) => {
      expect(diceRollsQuerySchema.safeParse({ limit }).success).toBe(false);
    },
  );
});
