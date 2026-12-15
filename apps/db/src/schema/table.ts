import { integer, jsonb, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * The game table of each campaign: map, tokens, combat, chat, journal… as one JSON document,
 * validated by `tableStateSchema` (@epiquest/schemas) when it is read back.
 *
 * One row per campaign. Not linked to a campaigns table: campaigns do not exist in the database
 * yet. TODO(#50): add the foreign key once the campaigns feature stores them.
 */
export const tableStates = pgTable("table_states", {
  campaignId: uuid("campaign_id").primaryKey(),
  /** The state's revision: a write never replaces a newer revision. */
  revision: integer("revision").notNull(),
  state: jsonb("state").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type TableStateRow = typeof tableStates.$inferSelect;
