import {
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

/**
 * Map library of each campaign (ADR 0007): the prepared version, copied onto the table when
 * placed. `walls` is validated by `wallSchema` when read back. No foreign key to `campaigns`: the
 * demo campaign is not stored; a deleted game's maps are deleted by the maps feature.
 */
export const maps = pgTable(
  "maps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id").notNull(),
    name: text("name").notNull(),
    columns: integer("columns").notNull(),
    rows: integer("rows").notNull(),
    walls: jsonb("walls").notNull().default([]),
    backgroundImageId: uuid("background_image_id").references(() => mapImages.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("maps_campaign_idx").on(table.campaignId, table.updatedAt)],
);

/** Background images, re-encoded as WebP on upload (ADR 0007). */
export const mapImages = pgTable(
  "map_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id").notNull(),
    data: bytea("data").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    byteSize: integer("byte_size").notNull(),
    sha256: text("sha256").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("map_images_campaign_idx").on(table.campaignId, table.createdAt)],
);

export type MapRow = typeof maps.$inferSelect;
export type MapImageRow = typeof mapImages.$inferSelect;
