import { MAX_EXPRESSION_LENGTH } from "@epiquest/rules";
import { z } from "zod";

/** Maximum length of a roll label ("Sword attack"). */
export const MAX_ROLL_LABEL_LENGTH = 100;

/**
 * Roll request sent to the server. The expression is parsed by the dice engine, which gives
 * precise errors (code and position): the contract only checks its shape here.
 */
export const diceRollRequestSchema = z.object({
  expression: z.string().min(1).max(MAX_EXPRESSION_LENGTH),
  /** Optional label, displayed as is: to escape when displayed (SEC-15). */
  label: z.string().trim().min(1).max(MAX_ROLL_LABEL_LENGTH).optional(),
});

export type DiceRollRequest = z.infer<typeof diceRollRequestSchema>;

const spanSchema = z.object({ start: z.number().int(), end: z.number().int() });

/** Result of a dice group: rolled values, rerolls, kept dice, subtotal. */
export const diceGroupRollSchema = z.object({
  count: z.number().int(),
  sides: z.number().int(),
  rolls: z.array(z.number().int()),
  rerolledFrom: z.array(z.number().int().nullable()),
  kept: z.array(z.boolean()),
  subtotal: z.number().int(),
  span: spanSchema,
});

/** Roll made by the server and stored in the history. */
export const diceRollSchema = z.object({
  id: z.uuid(),
  /** Canonical form: `2D6+3` becomes `2d6 + 3`. */
  expression: z.string(),
  label: z.string().nullable(),
  total: z.number().int(),
  groups: z.array(diceGroupRollSchema),
  /** Readable detail: `2d6 [3, 5] + 3 = 11`. */
  detail: z.string(),
  rolledAt: z.iso.datetime({ offset: true }),
});

/** Maximum number of rolls returned by `GET /dice/rolls`. */
export const MAX_DICE_ROLLS_PAGE = 100;

/**
 * Parameters of `GET /dice/rolls`: `limit` rolls, from newest to oldest. `before` resumes after
 * the roll that ends the previous page (its `nextCursor`).
 */
export const diceRollsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_DICE_ROLLS_PAGE).default(20),
  before: z.uuid().optional(),
});

/** A page of the history. `nextCursor` is to be passed as `before`; `null` on the last page. */
export const diceRollsPageSchema = z.object({
  rolls: z.array(diceRollSchema),
  nextCursor: z.uuid().nullable(),
});

export type DiceRollsQuery = z.infer<typeof diceRollsQuerySchema>;
export type DiceRollsPage = z.infer<typeof diceRollsPageSchema>;
export type DiceGroupRoll = z.infer<typeof diceGroupRollSchema>;
export type DiceRoll = z.infer<typeof diceRollSchema>;
