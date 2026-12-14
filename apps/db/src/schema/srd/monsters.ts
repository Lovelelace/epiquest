import { sql } from "drizzle-orm";
import { check, doublePrecision, index, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import type { MonsterAction } from "../../srd/monster-attacks.js";
import { srdColumns, srdSize } from "./common.js";

/** Monsters and NPCs. The challenge rating is a decimal number (1/8 = 0.125). */
export const srdMonsters = pgTable(
  "srd_monsters",
  {
    ...srdColumns(),
    size: srdSize("size").notNull(),
    type: text("type").notNull(),
    challengeRating: doublePrecision("challenge_rating").notNull(),
    armorClass: integer("armor_class").notNull(),
    hitPoints: integer("hit_points").notNull(),
    /** Monster actions; attacks are converted into effects when possible. */
    actions: jsonb("actions").$type<MonsterAction[]>().notNull().default([]),
  },
  (table) => [
    check("srd_monsters_challenge_rating_check", sql`${table.challengeRating} >= 0`),
    check("srd_monsters_hit_points_check", sql`${table.hitPoints} > 0`),
    index("srd_monsters_challenge_rating_idx").on(table.challengeRating),
    index("srd_monsters_type_idx").on(table.type),
    index("srd_monsters_search_idx").using("gin", table.search),
  ],
);

export type SrdMonster = typeof srdMonsters.$inferSelect;
export type NewSrdMonster = typeof srdMonsters.$inferInsert;
