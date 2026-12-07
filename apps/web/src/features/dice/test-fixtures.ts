import type { DiceRoll } from "@epiquest/schemas";

/** Jet d'exemple : avantage (2d20kh1) avec un 1 relancé, plus 5. */
export const ADVANTAGE_ROLL: DiceRoll = {
  id: "0f8e2a1c-5b3d-4c6e-9f7a-1b2c3d4e5f60",
  expression: "2d20ro1kh1 + 5",
  label: "Attaque",
  total: 20,
  groups: [
    {
      count: 2,
      sides: 20,
      rolls: [15, 9],
      rerolledFrom: [1, null],
      kept: [true, false],
      subtotal: 15,
      span: { start: 0, end: 10 },
    },
  ],
  detail: "2d20ro1kh1 [1→15, (9)] + 5 = 20",
  rolledAt: "2026-12-07T10:00:00.000Z",
};
