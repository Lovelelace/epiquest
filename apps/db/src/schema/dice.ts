import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Historique des jets de dés libres, lancés par le serveur (`POST /dice/rolls`).
 *
 * Pas encore rattaché à une campagne ni à un joueur : ces notions n'existent pas en base.
 * TODO(#50): ajouter la campagne et l'auteur quand la feature comptes et campagnes existera.
 */
export const diceRolls = pgTable(
  "dice_rolls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Forme canonique de l'expression (`2d6 + 3`). */
    expression: text("expression").notNull(),
    label: text("label"),
    total: integer("total").notNull(),
    /** Détail de chaque groupe de dés (valeurs, relances, dés gardés), validé côté serveur. */
    groups: jsonb("groups").notNull(),
    /** Texte lisible du jet (`2d6 [3, 5] + 3 = 11`). */
    detail: text("detail").notNull(),
    rolledAt: timestamp("rolled_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("dice_rolls_rolled_at_idx").on(table.rolledAt)],
);

export type DiceRollRow = typeof diceRolls.$inferSelect;
