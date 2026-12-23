import type { RollMode } from "../combat/conditions.js";
import type { DiceExpression } from "./ast.js";
import {
  EMPTY_POOL,
  MAX_BONUS,
  MAX_TRAY_DICE,
  PALETTE_DICE,
  physicalKinds,
  plannedGroups,
  type DicePool,
  type PaletteDie,
} from "./palette.js";
import { parseDiceExpression } from "./parser.js";

/** Palette settings that rebuild a roll: its dice, its bonus, its advantage. */
export interface PaletteSetup {
  pool: DicePool;
  bonus: number;
  mode: RollMode;
}

const isPaletteDie = (sides: number): sides is PaletteDie =>
  (PALETTE_DICE as readonly number[]).includes(sides);

/**
 * Rebuilds in the palette the roll described by `expression` (`2d20kh1 + 1d6 + 3`), to reroll it.
 *
 * The palette can build a sum of dice groups and constants, plus advantage or disadvantage on a
 * single d20 (`2d20kh1`, `2d20kl1`). It cannot build anything else: rerolls (`ro`), other "keep"
 * (`4d6kh3`), subtracted dice, multiplication, division, a bonus beyond ±30 or more than 24 dice.
 * For those rolls, the function returns `null`.
 */
export function paletteSetupFor(expression: string): PaletteSetup | null {
  let tree: DiceExpression;
  try {
    tree = parseDiceExpression(expression);
  } catch {
    return null;
  }

  const pool: DicePool = { ...EMPTY_POOL };
  let bonus = 0;
  let mode: RollMode = "normal";
  let advantageGroups = 0;

  // Walks the sum; `sign` is -1 under a subtraction or a unary minus.
  const visit = (node: DiceExpression, sign: 1 | -1): boolean => {
    switch (node.type) {
      case "number":
        bonus += sign * node.value;
        return true;
      case "negate":
        return visit(node.operand, sign === 1 ? -1 : 1);
      case "binary":
        if (node.operator === "+") return visit(node.left, sign) && visit(node.right, sign);
        if (node.operator === "-") {
          return visit(node.left, sign) && visit(node.right, sign === 1 ? -1 : 1);
        }
        return false;
      case "dice": {
        if (sign === -1 || node.reroll || !isPaletteDie(node.sides)) return false;
        if (node.keep) {
          const advantage = node.sides === 20 && node.count === 2 && node.keep.count === 1;
          if (!advantage) return false;
          mode = node.keep.mode === "highest" ? "advantage" : "disadvantage";
          advantageGroups += 1;
          pool[20] += 1;
          return true;
        }
        pool[node.sides] += node.count;
        return true;
      }
    }
  };

  if (!visit(tree, 1)) return null;
  // Palette advantage applies to a single d20: no other d20 alongside it.
  if (advantageGroups > 1 || (advantageGroups === 1 && pool[20] !== 1)) return null;
  if (Math.abs(bonus) > MAX_BONUS) return null;
  if (PALETTE_DICE.every((die) => pool[die] === 0)) return null;
  if (physicalKinds(plannedGroups(pool, mode)).length > MAX_TRAY_DICE) return null;
  return { pool, bonus, mode };
}
