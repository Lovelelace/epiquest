import { index, pgEnum, pgTable, text } from "drizzle-orm/pg-core";
import { srdColumns } from "./common.js";

/** Origin of an item: regular equipment or magic item. */
export const srdItemKind = pgEnum("srd_item_kind", ["equipment", "magic_item"]);

/** Items: equipment (weapons, armor, gear) and magic items. */
export const srdItems = pgTable(
  "srd_items",
  {
    ...srdColumns(),
    kind: srdItemKind("kind").notNull(),
    category: text("category").notNull(),
    rarity: text("rarity"),
  },
  (table) => [
    index("srd_items_kind_category_idx").on(table.kind, table.category),
    index("srd_items_search_idx").using("gin", table.search),
  ],
);

export type SrdItem = typeof srdItems.$inferSelect;
export type NewSrdItem = typeof srdItems.$inferInsert;
