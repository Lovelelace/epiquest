import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Save points of a campaign's table ("End of session 3"): a copy of the whole state the GM can
 * go back to. Validated by `tableStateSchema` when restored.
 */
export const tableSnapshots = pgTable(
  "table_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id").notNull(),
    name: text("name").notNull(),
    state: jsonb("state").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("table_snapshots_campaign_idx").on(table.campaignId, table.createdAt)],
);

export type TableSnapshotRow = typeof tableSnapshots.$inferSelect;
