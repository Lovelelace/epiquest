import { integer, jsonb, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { campaigns } from "./campaigns.js";

/**
 * A game's table: map, tokens, fog and roll log, saved after every action (ADR 0006). The whole
 * state is one JSON document checked against `tableStateSchema` when it is read back (DATA-05);
 * `revision` repeats the document's own so that it can be read without parsing it.
 */
export const campaignTables = pgTable("campaign_tables", {
  campaignId: uuid("campaign_id")
    .primaryKey()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  state: jsonb("state").notNull(),
  revision: integer("revision").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CampaignTableRow = typeof campaignTables.$inferSelect;
