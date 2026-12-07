import type { DiceRoll } from "@epiquest/schemas";

/** Jet de la palette : avantage (2d20kh1) plus 5. */
export const ADVANTAGE_ROLL: DiceRoll = {
  id: "0f8e2a1c-5b3d-4c6e-9f7a-1b2c3d4e5f60",
  expression: "2d20kh1 + 5",
  label: "Attaque",
  total: 20,
  groups: [
    {
      count: 2,
      sides: 20,
      rolls: [15, 9],
      rerolledFrom: [null, null],
      kept: [true, false],
      subtotal: 15,
      span: { start: 0, end: 7 },
    },
  ],
  detail: "2d20kh1 [15, (9)] + 5 = 20",
  rolledAt: "2026-12-07T10:00:00.000Z",
};

/** Jet venu d'une autre vue : un 1 relancé (`ro1`), puis le meilleur gardé. */
export const REROLL_ROLL: DiceRoll = {
  ...ADVANTAGE_ROLL,
  id: "5c1d9e2b-7a4f-4b8e-a3c6-2d4e6f8a0b1c",
  expression: "2d20ro1kh1 + 5",
  groups: [{ ...ADVANTAGE_ROLL.groups[0]!, rerolledFrom: [1, null], span: { start: 0, end: 10 } }],
  detail: "2d20ro1kh1 [1→15, (9)] + 5 = 20",
};
