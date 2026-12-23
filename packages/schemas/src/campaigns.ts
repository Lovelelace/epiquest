import { z } from "zod";
import { characterSummarySchema } from "./characters.js";

/** Limits of a game's settings. */
export const MAX_CAMPAIGN_NAME_LENGTH = 80;
export const MAX_CAMPAIGN_DESCRIPTION_LENGTH = 1000;
export const MIN_CAMPAIGN_PLAYERS = 1;
export const MAX_CAMPAIGN_PLAYERS = 8;
export const DEFAULT_CAMPAIGN_PLAYERS = 5;

/**
 * Letters and digits of an invite code, without those that are easy to confuse when read aloud
 * or copied by hand: no I, L, O, 0 or 1.
 */
export const INVITE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;

const inviteCodePattern = new RegExp(`^[${INVITE_CODE_ALPHABET}]{${INVITE_CODE_LENGTH}}$`);

/**
 * An invite code as typed or pasted (`k7qm-2xta`, `K7QM 2XTA`) in its stored form (`K7QM2XTA`),
 * or `null` if it cannot be a code.
 */
export function normalizeInviteCode(input: string): string | null {
  const code = input.replace(/[\s-]/g, "").toUpperCase();
  return inviteCodePattern.test(code) ? code : null;
}

/** An invite code as shown to people: `K7QM-2XTA`. */
export function formatInviteCode(code: string): string {
  const half = INVITE_CODE_LENGTH / 2;
  return `${code.slice(0, half)}-${code.slice(half)}`;
}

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

/** Removing and blocking a player: `POST /campaigns/:id/bans`, GM only. */
export const banMemberRequestSchema = z.strictObject({ userId: z.uuid() });

/** A player choosing their character for the game, or none: `PUT /campaigns/:id/character`. */
export const chooseCharacterRequestSchema = z.strictObject({ characterId: z.uuid().nullable() });

/** A member as the lobby shows them: their display name, never their email address. */
export const campaignMemberSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  role: campaignRoleSchema,
  /** The character a player brings to the game; `null` for none, and for the GM. */
  character: characterSummarySchema.nullable(),
  joinedAt: z.iso.datetime({ offset: true }),
});

/** A player the GM removed and blocked: they cannot join again until unblocked. */
export const campaignBanSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  bannedAt: z.iso.datetime({ offset: true }),
});

/**
 * A game as its member sees it in the lobby. Every member gets the invite code, to share it;
 * `null` when the GM closed invitations. `bans` is only given to the GM (`null` for a player).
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
  bans: z.array(campaignBanSchema).nullable(),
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

/**
 * Where the person opening an invitation stands. Without a session, only `open` or `full`.
 * `member`: already in the game (go to the lobby); `banned`: the GM removed and blocked them.
 */
export const invitationStatusSchema = z.enum(["open", "full", "member", "banned"]);

/**
 * What an invitation shows before joining: `GET /invitations/:code`, also without a session.
 * `campaignId` is only given to a member, to open the lobby.
 */
export const invitationPreviewSchema = z.object({
  name: z.string(),
  gmName: z.string(),
  playerCount: z.int(),
  maxPlayers: z.int(),
  status: invitationStatusSchema,
  campaignId: z.uuid().nullable(),
});

/**
 * Lobby real time, on the Socket.IO namespace `/lobby`. The session identifies the
 * connection (a cookie, or the mobile app's token in `auth.token`). The client watches one game; the server then sends `changed` after every change
 * to its settings, members or invitations, and the client reads the game again over HTTP.
 */
export const LOBBY_NAMESPACE = "/lobby";
export const LOBBY_EVENTS = {
  watch: "lobby:watch",
  changed: "lobby:changed",
} as const;

/** Client → server: watch a game's lobby (members only). */
export const watchLobbyMessageSchema = z.strictObject({ campaignId: z.uuid() });

/** Server → client: something changed in the watched game. */
export const lobbyChangedSchema = z.object({ campaignId: z.uuid() });

/** Server's answer to `watch`. */
export const lobbyAckSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }),
  z.object({
    ok: z.literal(false),
    code: z.enum(["INVALID_MESSAGE", "UNAUTHENTICATED", "CAMPAIGN_NOT_FOUND"]),
  }),
]);

export type CampaignRole = z.infer<typeof campaignRoleSchema>;
export type CreateCampaignRequest = z.infer<typeof createCampaignRequestSchema>;
export type UpdateCampaignRequest = z.infer<typeof updateCampaignRequestSchema>;
export type TransferGmRequest = z.infer<typeof transferGmRequestSchema>;
export type ChooseCharacterRequest = z.infer<typeof chooseCharacterRequestSchema>;
export type CampaignMember = z.infer<typeof campaignMemberSchema>;
export type Campaign = z.infer<typeof campaignSchema>;
export type CampaignSummary = z.infer<typeof campaignSummarySchema>;
export type BanMemberRequest = z.infer<typeof banMemberRequestSchema>;
export type CampaignBan = z.infer<typeof campaignBanSchema>;
export type InvitationStatus = z.infer<typeof invitationStatusSchema>;
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
export type WatchLobbyMessage = z.infer<typeof watchLobbyMessageSchema>;
export type LobbyChanged = z.infer<typeof lobbyChangedSchema>;
export type LobbyAck = z.infer<typeof lobbyAckSchema>;
