import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./accounts.js";

/**
 * Character creation wizard drafts. Choices are stored as is (JSON validated by
 * `draftChoicesSchema` on the server): they stay incomplete until the character is created.
 */
export const characterDrafts = pgTable("character_drafts", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Account that started the draft; `null` for a visitor, whose draft opens by its address. */
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "cascade" }),
  step: text("step").notNull().default("species"),
  choices: jsonb("choices").notNull(),
  /** 4d6 rolls made by the server; `null` until the player has rolled. */
  abilityRolls: jsonb("ability_rolls"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CharacterDraftRow = typeof characterDrafts.$inferSelect;

/**
 * Created characters. The choices (`choices`) are the source of truth: stats are recomputed by
 * the rules engine on every read. `state` holds what changes during play.
 */
export const characters = pgTable(
  "characters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Account the character belongs to: the only one that may change it (SEC-07). */
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    level: integer("level").notNull().default(1),
    speciesSlug: text("species_slug").notNull(),
    classSlug: text("class_slug").notNull(),
    backgroundSlug: text("background_slug").notNull(),
    subclassSlug: text("subclass_slug"),
    choices: jsonb("choices").notNull(),
    state: jsonb("state").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("characters_owner_id_idx").on(table.ownerId)],
);

/** History of a character's changes (creation, HP, rests, inventory, levels…). */
export const characterHistory = pgTable(
  "character_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    summary: text("summary").notNull(),
    payload: jsonb("payload").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("character_history_character_idx").on(table.characterId, table.at)],
);

export type CharacterRow = typeof characters.$inferSelect;
export type CharacterHistoryRow = typeof characterHistory.$inferSelect;

/** Sheet rolls made by the dice engine, with their visibility (public, private, hidden). */
export const characterRolls = pgTable(
  "character_rolls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    /** Canonical form of the rolled expression (`2d20kh1 + 5`). */
    expression: text("expression").notNull(),
    /** Breakdown of each dice group (values, kept dice), in the dice engine format. */
    groups: jsonb("groups").notNull(),
    /** Human-readable text of the roll (`2d20kh1 [15, (9)] + 5 = 20`). */
    detail: text("detail").notNull(),
    total: integer("total").notNull(),
    visibility: text("visibility").notNull(),
    rolledAt: timestamp("rolled_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("character_rolls_character_idx").on(table.characterId, table.rolledAt)],
);

export type CharacterRollRow = typeof characterRolls.$inferSelect;
