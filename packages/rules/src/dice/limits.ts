/** Allowed die sizes: the game dice. */
export const DIE_SIZES = [4, 6, 8, 10, 12, 20, 100] as const;
export type DieSize = (typeof DIE_SIZES)[number];

/** Maximum number of dice in a single group (for example 100d6). */
export const MAX_DICE_PER_GROUP = 100;

/** Largest constant accepted in an expression (covers for example 4d6 * 100). */
export const MAX_CONSTANT = 1000;

/** Maximum length of an entered expression, in characters. */
export const MAX_EXPRESSION_LENGTH = 200;

export function isDieSize(value: number): value is DieSize {
  return (DIE_SIZES as readonly number[]).includes(value);
}
