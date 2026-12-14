import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * History of free dice rolls, made by the server (`POST /dice/rolls`).
 *
 * Not yet linked to a campaign or a player: those concepts do not exist in the database yet.
 * TODO(#50): add the campaign and the author once the accounts and campaigns feature exists.
 */
export const diceRolls = pgTable(
  "dice_rolls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Canonical form of the expression (`2d6 + 3`). */
    expression: text("expression").notNull(),
    label: text("label"),
    total: integer("total").notNull(),
    /** Breakdown of each dice group (values, rerolls, kept dice), validated on the server. */
    groups: jsonb("groups").notNull(),
    /** Human-readable text of the roll (`2d6 [3, 5] + 3 = 11`). */
    detail: text("detail").notNull(),
    rolledAt: timestamp("rolled_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("dice_rolls_rolled_at_idx").on(table.rolledAt)],
);

export type DiceRollRow = typeof diceRolls.$inferSelect;
