import { z } from "zod";

/** Limits of a game's settings. */
export const MAX_CAMPAIGN_NAME_LENGTH = 80;
export const MAX_CAMPAIGN_DESCRIPTION_LENGTH = 1000;
export const MIN_CAMPAIGN_PLAYERS = 1;
export const MAX_CAMPAIGN_PLAYERS = 8;
export const DEFAULT_CAMPAIGN_PLAYERS = 5;

/** A member's role in a game: one GM, and players. */
export const campaignRoleSchema = z.enum(["gm", "player"]);

/** Settings that the GM chooses when creating the game and changes later in the lobby. */
const settingsShape = {
  /** Name, to escape when displayed (SEC-15). */
  name: z.string().trim().min(1).max(MAX_CAMPAIGN_NAME_LENGTH),
  description: z.string().trim().max(MAX_CAMPAIGN_DESCRIPTION_LENGTH),
  /** Players at most, GM not counted. */
  maxPlayers: z.int().min(MIN_CAMPAIGN_PLAYERS).max(MAX_CAMPAIGN_PLAYERS),
  /** Whether players may move their own token on the table map. */
  playersMoveTokens: z.boolean(),
};

/** Creating a game: `POST /campaigns`. Whoever creates it becomes its GM. */
export const createCampaignRequestSchema = z.strictObject({
  name: settingsShape.name,
  description: settingsShape.description.default(""),
  maxPlayers: settingsShape.maxPlayers.default(DEFAULT_CAMPAIGN_PLAYERS),
  playersMoveTokens: settingsShape.playersMoveTokens.default(false),
});

/** Changing settings: `PATCH /campaigns/:id`, GM only. At least one setting. */
export const updateCampaignRequestSchema = z
  .strictObject({
    name: settingsShape.name.optional(),
    description: settingsShape.description.optional(),
    maxPlayers: settingsShape.maxPlayers.optional(),
    playersMoveTokens: settingsShape.playersMoveTokens.optional(),
  })
  .refine((value) => Object.values(value).some((setting) => setting !== undefined), {
    message: "Change at least one setting.",
  });

/** Handing the GM role to a player: `POST /campaigns/:id/transfer-gm`. */
export const transferGmRequestSchema = z.strictObject({ userId: z.uuid() });

/** A member as the lobby shows them: their display name, never their email address. */
export const campaignMemberSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  role: campaignRoleSchema,
  joinedAt: z.iso.datetime({ offset: true }),
});

/**
 * A game as its member sees it in the lobby. `inviteCode` is only given to the GM (`null` for a
 * player): the GM decides who to share it with.
 */
export const campaignSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  maxPlayers: z.int(),
  playersMoveTokens: z.boolean(),
  /** The role of whoever asks. */
  myRole: campaignRoleSchema,
  members: z.array(campaignMemberSchema),
  inviteCode: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

/** A line of "My games": `GET /campaigns`. */
export const campaignSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  myRole: campaignRoleSchema,
  /** The GM's display name. */
  gmName: z.string(),
  playerCount: z.int(),
  maxPlayers: z.int(),
});

export type CampaignRole = z.infer<typeof campaignRoleSchema>;
export type CreateCampaignRequest = z.infer<typeof createCampaignRequestSchema>;
export type UpdateCampaignRequest = z.infer<typeof updateCampaignRequestSchema>;
export type TransferGmRequest = z.infer<typeof transferGmRequestSchema>;
export type CampaignMember = z.infer<typeof campaignMemberSchema>;
export type Campaign = z.infer<typeof campaignSchema>;
export type CampaignSummary = z.infer<typeof campaignSummarySchema>;
