import type { DiceGroupRoll } from "../dice/evaluate.js";
import type { RollDie } from "../dice/random.js";
import { rollDice } from "../dice/roll.js";

export const D20_SIDES = 20;

/** d20 roll: normal, with advantage (the best of 2d20) or with disadvantage (the worst). */
export type D20Mode = "normal" | "advantage" | "disadvantage";

/**
 * Character sheet roll, in the dice engine format: canonical expression, total, detail of each
 * dice group (kept and dropped dice) and readable text (`2d20kh1 [15, (9)] + 5 = 20`).
 */
export interface RollResult {
  expression: string;
  total: number;
  groups: DiceGroupRoll[];
  detail: string;
}

function withModifier(dice: string, modifier: number): string {
  if (modifier === 0) return dice;
  return modifier > 0 ? `${dice} + ${modifier}` : `${dice} - ${Math.abs(modifier)}`;
}

const D20_BY_MODE: Record<D20Mode, string> = {
  normal: "1d20",
  advantage: "2d20kh1",
  disadvantage: "2d20kl1",
};

/**
 * d20 roll plus a modifier: ability check, saving throw, skill, attack, initiative. With
 * advantage, the engine rolls 2d20 and keeps the best.
 *
 * @throws RangeError if `rollDie` returns an impossible value.
 */
export function rollCheck(
  rollDie: RollDie,
  modifier: number,
  mode: D20Mode = "normal",
): RollResult {
  const { expression, total, groups, detail } = rollDice(
    withModifier(D20_BY_MODE[mode], modifier),
    rollDie,
  );
  return { expression, total, groups, detail };
}

/**
 * Damage roll: the weapon or spell dice, in the full engine notation (`1d8`, `2d6 + 1d4`…), plus
 * a modifier. Damage never goes below 0: the detail says so.
 *
 * @throws DiceSyntaxError if the dice are not a valid expression.
 * @throws RangeError if `rollDie` returns an impossible value.
 */
export function rollDamage(rollDie: RollDie, damageDice: string, modifier: number): RollResult {
  const { expression, total, groups, detail } = rollDice(
    withModifier(damageDice.trim(), modifier),
    rollDie,
  );
  if (total >= 0) return { expression, total, groups, detail };
  return { expression, total: 0, groups, detail: `${detail}, damage reduced to 0` };
}
