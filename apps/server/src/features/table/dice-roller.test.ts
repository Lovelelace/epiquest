import { createSequenceRandom } from "@epiquest/rules";
import { describe, expect, it } from "vitest";
import { EngineDiceRoller } from "./dice-roller.js";

describe("EngineDiceRoller", () => {
  it("lance l'expression avec le moteur et renvoie son détail", () => {
    const roller = new EngineDiceRoller(createSequenceRandom([3, 5]));
    expect(roller.roll("2D6+4")).toEqual({
      ok: true,
      outcome: {
        expression: "2d6 + 4",
        total: 12,
        detail: "2d6 [3, 5] + 4 = 12",
        groups: [
          {
            count: 2,
            sides: 6,
            rolls: [3, 5],
            rerolledFrom: [null, null],
            kept: [true, true],
            subtotal: 8,
            span: { start: 0, end: 3 },
          },
        ],
      },
    });
  });

  it("comprend toute la notation : avantage, relances, opérations", () => {
    const roller = new EngineDiceRoller(createSequenceRandom([1, 15, 9]));
    const result = roller.roll("2d20ro1kh1 + 5");
    expect(result).toMatchObject({
      ok: true,
      outcome: { total: 20, detail: "2d20ro1kh1 [1→15, (9)] + 5 = 20" },
    });
  });

  it("tire chaque dé avec le tirage injecté", () => {
    const asked: number[] = [];
    const roller = new EngineDiceRoller((sides) => {
      asked.push(sides);
      return 1;
    });
    roller.roll("1d8 + 1d20");
    expect(asked).toEqual([8, 20]);
  });

  it.each([
    ["2d7", "INVALID_DIE_SIZE"],
    ["", "EMPTY_EXPRESSION"],
    ["attaque", "UNEXPECTED_CHARACTER"],
    ["1d6 / 0", "DIVISION_BY_ZERO"],
  ])("refuse « %s » avec le message du moteur", (expression) => {
    const result = new EngineDiceRoller(() => 1).roll(expression);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message.length).toBeGreaterThan(0);
  });
});
