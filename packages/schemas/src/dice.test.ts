import { describe, expect, it } from "vitest";
import { diceNotationSchema } from "./dice.js";

describe("diceNotationSchema", () => {
  it.each(["1d6", "d20", "2d6 + 3", "4d4+2d4-1", "10", "1D8", "2d20kh1 + 5", "1d6 * 2", "4d6kh3"])(
    "accepte %s, comme le moteur de dés",
    (notation) => {
      expect(diceNotationSchema.safeParse(notation).success).toBe(true);
    },
  );

  it.each(["", "2d", "d0", "1d6 +", "3 fire", "1d6 + 1d", "2d7"])("refuse « %s »", (notation) => {
    expect(diceNotationSchema.safeParse(notation).success).toBe(false);
  });

  it("donne le message précis du moteur", () => {
    const result = diceNotationSchema.safeParse("2d7");
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(
      /^Expression de dés invalide : Le dé à 7 faces/,
    );
  });
});
