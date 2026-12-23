import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./accounts.js";
import { characters } from "./characters.js";

/**
 * Games (campaigns) and their settings. The GM changes the settings from the lobby. The invite
 * code lets players join; the GM can regenerate it to cut off the old one, or close invitations
 * (`null` code).
 */
export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Name and description, to be escaped when rendered (SEC-15). */
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** Players at most, GM not counted. */
    maxPlayers: integer("max_players").notNull(),
    /** Whether players may move their own token on the table map. */
    playersMoveTokens: boolean("players_move_tokens").notNull().default(false),
    /** Invite code, in uppercase without separator (`K7QM2XTA`); `null` when invitations are closed. */
    inviteCode: text("invite_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("campaigns_invite_code_idx").on(table.inviteCode)],
);

export type CampaignRow = typeof campaigns.$inferSelect;

/**
 * Members of a game, with their role. A game always has exactly one GM: the partial unique
 * index refuses a second one, even with two simultaneous requests.
 */
export const campaignMembers = pgTable(
  "campaign_members",
  {
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** `gm` or `player`. */
    role: text("role").notNull(),
    /** The character a player brings to the game: one per player, in one game at a time. */
    characterId: uuid("character_id").references(() => characters.id, { onDelete: "set null" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.campaignId, table.userId] }),
    index("campaign_members_user_id_idx").on(table.userId),
    uniqueIndex("campaign_members_character_id_idx").on(table.characterId),
    uniqueIndex("campaign_members_one_gm_idx")
      .on(table.campaignId)
      .where(sql`${table.role} = 'gm'`),
  ],
);

export type CampaignMemberRow = typeof campaignMembers.$inferSelect;

/**
 * Players the GM removed and blocked: they can no longer join with the invite code, until the GM
 * unblocks them.
 */
export const campaignBans = pgTable(
  "campaign_bans",
  {
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bannedAt: timestamp("banned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.campaignId, table.userId] })],
);

export type CampaignBanRow = typeof campaignBans.$inferSelect;
