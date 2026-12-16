import { MAX_EXPRESSION_LENGTH } from "@epiquest/rules";
import { z } from "zod";
import { diceGroupRollSchema } from "./dice-rolls.js";

/**
 * Real-time contracts of the game table (GM / player synchronization).
 *
 * Two views of the same table:
 * - `TableState`: the full state, sent only to the GM room;
 * - `PlayerTableView`: the view projected for players, without any hidden field (SEC-08).
 *   Its objects are strict: an extra field fails validation, which lets tests prove that no
 *   hidden data slips in (TEST-07).
 */

/** Maximum size of a grid side, in cells. */
export const MAX_GRID_SIZE = 100;
/** Number of rolls kept in the table history. */
export const MAX_ROLL_HISTORY = 50;
/** Maximum number of cells changed by a single fog action. */
export const MAX_FOG_CELLS_PER_ACTION = MAX_GRID_SIZE * MAX_GRID_SIZE;
/** Maximum number of walls on a map: about two edges per cell. */
export const MAX_WALLS = 2 * MAX_GRID_SIZE * MAX_GRID_SIZE;

/** Fastest speed a token may have, in feet (5e: 5 ft per cell). */
export const MAX_TOKEN_SPEED_FEET = 300;
/** Speed of a new token, in feet (30 ft, 9 m: most characters). */
export const DEFAULT_TOKEN_SPEED_FEET = 30;
/** Most tokens on one table. */
export const MAX_TOKENS = 500;

const NAME_MAX_LENGTH = 120;
const NOTES_MAX_LENGTH = 2000;

export const campaignIdSchema = z.uuid();
export const tokenIdSchema = z.uuid();

/** Audience of a room: the GM sees everything, players see the projected view. */
export const tableAudienceSchema = z.enum(["gm", "players"]);

/** Grid cell, counted from 0 at the top left. */
export const gridPositionSchema = z.strictObject({
  column: z
    .int()
    .min(0)
    .max(MAX_GRID_SIZE - 1),
  row: z
    .int()
    .min(0)
    .max(MAX_GRID_SIZE - 1),
});

/** `vertical`: left edge of the cell; `horizontal`: top edge (ADR 0004). */
export const wallOrientationSchema = z.enum(["horizontal", "vertical"]);

/**
 * Wall on the shared edge of two neighboring cells (ADR 0004). Map bounds are checked by the
 * action that places the wall: a wall on the border is rejected.
 */
export const wallSchema = z.strictObject({
  orientation: wallOrientationSchema,
  column: z.int().min(0).max(MAX_GRID_SIZE),
  row: z.int().min(0).max(MAX_GRID_SIZE),
});

export const tableMapSchema = z.strictObject({
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  columns: z.int().min(1).max(MAX_GRID_SIZE),
  rows: z.int().min(1).max(MAX_GRID_SIZE),
  /** Empty by default: a state saved before walls existed stays valid. */
  walls: z.array(wallSchema).max(MAX_WALLS).default([]),
});

/** `character`: player character; `creature`: monster or NPC; `object`: scenery element. */
export const tokenKindSchema = z.enum(["character", "creature", "object"]);

export const hitPointsSchema = z
  .strictObject({
    current: z.int().min(0),
    maximum: z.int().min(1),
  })
  .refine((hitPoints) => hitPoints.current <= hitPoints.maximum, {
    message: "Current HP cannot exceed the maximum",
    path: ["current"],
  });

/** A player's identifier at the table: an account, or a demo user at the demo table. */
export const tableUserIdSchema = z.string().trim().min(1).max(64);

/** A speed in feet, by steps of 5 ft (one cell). */
export const tokenSpeedSchema = z.int().min(0).max(MAX_TOKEN_SPEED_FEET).multipleOf(5);

/**
 * Token as the GM sees it. By default, a token is hidden from players (SEC-10). The fields added
 * later have defaults, so that a table saved before them stays valid (ADR 0006).
 */
export const tableTokenSchema = z.strictObject({
  id: tokenIdSchema,
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  kind: tokenKindSchema,
  position: gridPositionSchema,
  isVisibleToPlayers: z.boolean().default(false),
  hitPoints: hitPointsSchema.nullable(),
  gmNotes: z.string().max(NOTES_MAX_LENGTH).default(""),
  /** The player who controls the token, given by the GM; `null`: the GM's alone. */
  ownerId: tableUserIdSchema.nullable().default(null),
  /** Walking speed in feet. */
  speed: tokenSpeedSchema.default(DEFAULT_TOKEN_SPEED_FEET),
  /** Feet its owner has moved it since the GM's last "New round". */
  movementUsed: z.int().min(0).default(0),
});

/** `public`: visible to everyone; `gm`: secret GM roll, never sent to players. */
export const tableRollVisibilitySchema = z.enum(["public", "gm"]);

/** Who made a roll: identifier and display name ("GM", "Player 1"…). */
export const tableRollAuthorSchema = z.strictObject({
  id: z.string().min(1).max(NAME_MAX_LENGTH),
  name: z.string().min(1).max(NAME_MAX_LENGTH),
});

/**
 * Result of a roll, always made by the server with the dice engine (SEC-02). Same fields as the
 * rolls of `POST /dice/rolls`: canonical expression, dice groups, readable detail.
 */
export const tableRollSchema = z.strictObject({
  id: z.uuid(),
  label: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  /** Canonical form: `2D20KH1+5` becomes `2d20kh1 + 5`. */
  expression: z.string().min(1).max(MAX_EXPRESSION_LENGTH),
  total: z.int(),
  // Strict, like the rest of the player view: an extra field fails validation.
  groups: z.array(diceGroupRollSchema.strict()),
  /** Readable detail: `2d20kh1 [15, (9)] + 5 = 20`. */
  detail: z.string(),
  visibility: tableRollVisibilitySchema,
  author: tableRollAuthorSchema,
  rolledAt: z.iso.datetime(),
});

/** Full table state, GM only. `revision` increases with every change. */
export const tableStateSchema = z.strictObject({
  campaignId: campaignIdSchema,
  revision: z.int().min(0),
  map: tableMapSchema,
  tokens: z.array(tableTokenSchema).max(MAX_TOKENS),
  revealedCells: z.array(gridPositionSchema),
  rolls: z.array(tableRollSchema).max(MAX_ROLL_HISTORY),
});

/** Approximate health status of a creature, shown to players instead of HP. */
export const healthStatusSchema = z.enum(["unharmed", "wounded", "bloodied", "down"]);

/** Token health as players see it: exact for a player character, approximate otherwise. */
export const playerTokenHealthSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("exact"), current: z.int().min(0), maximum: z.int().min(1) }),
  z.strictObject({ type: z.literal("approximate"), status: healthStatusSchema }),
]);

/** A player's own token: how far it may still go this round, in feet. */
export const playerTokenMovementSchema = z.strictObject({
  speed: tokenSpeedSchema,
  used: z.int().min(0),
});

export const playerTokenSchema = z.strictObject({
  id: tokenIdSchema,
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  kind: tokenKindSchema,
  position: gridPositionSchema,
  health: playerTokenHealthSchema.nullable(),
  /** The viewer controls this token (exact HP, always shown to them). */
  isMine: z.boolean(),
  /** Only for the viewer's own tokens; `null` for every other one. */
  movement: playerTokenMovementSchema.nullable(),
});

/** Roll as players see it: public rolls only, so without a visibility field. */
export const playerRollSchema = tableRollSchema.omit({ visibility: true });

/** Table view sent to the player room. */
export const playerTableViewSchema = z.strictObject({
  campaignId: campaignIdSchema,
  revision: z.int().min(0),
  map: tableMapSchema,
  tokens: z.array(playerTokenSchema),
  revealedCells: z.array(gridPositionSchema),
  rolls: z.array(playerRollSchema).max(MAX_ROLL_HISTORY),
});

/**
 * Identity sent when connecting to Socket.IO (handshake `auth`).
 * Temporary: will be replaced by the session from the accounts and campaigns feature.
 */
export const tableHandshakeSchema = z.strictObject({
  userId: z.string().trim().min(1).max(64),
});

/** Socket.IO event names of the table. */
export const TABLE_EVENTS = {
  join: "table:join",
  moveToken: "table:move-token",
  moveOwnToken: "table:move-own-token",
  createToken: "table:create-token",
  setTokenOwner: "table:set-token-owner",
  setTokenSpeed: "table:set-token-speed",
  newRound: "table:new-round",
  setFog: "table:set-fog",
  setTokenVisibility: "table:set-token-visibility",
  setHitPoints: "table:set-hit-points",
  setWalls: "table:set-walls",
  roll: "table:roll",
  playerRoll: "table:player-roll",
  gmState: "table:state",
  playerView: "table:player-view",
  accessLost: "table:access-lost",
} as const;

/** Client → server: join a campaign room for an audience. */
export const joinTableMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  audience: tableAudienceSchema,
});

/** Client (GM) → server: move a token. */
export const moveTokenMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  position: gridPositionSchema,
});

/**
 * Client (player) → server: move one's own token. Allowed when the game lets players move their
 * token; walls block, and the move costs its length from the token's speed this round.
 */
export const moveOwnTokenMessageSchema = moveTokenMessageSchema;

/** Client (GM) → server: put a new token on the map. The server gives it its identifier. */
export const createTokenMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  kind: tokenKindSchema,
  position: gridPositionSchema,
  /** Maximum HP, the token starting unharmed; `null`: no HP (an object). */
  hitPointsMaximum: z.int().min(1).max(10_000).nullable(),
  speed: tokenSpeedSchema,
  isVisibleToPlayers: z.boolean(),
  ownerId: tableUserIdSchema.nullable(),
});

/** Client (GM) → server: give a token to a player of the game, or take it back (`null`). */
export const setTokenOwnerMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  ownerId: tableUserIdSchema.nullable(),
});

/** Client (GM) → server: change a token's speed, in feet. */
export const setTokenSpeedMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  speed: tokenSpeedSchema,
});

/** Client (GM) → server: a new round, every token's movement back to full (or one token's). */
export const newRoundMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema.optional(),
});

/** Client (GM) → server: reveal or cover cells. */
export const setFogMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  cells: z.array(gridPositionSchema).min(1).max(MAX_FOG_CELLS_PER_ACTION),
  isRevealed: z.boolean(),
});

/** Client (GM) → server: place (`isPresent`) or remove walls. */
export const setWallsMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  walls: z.array(wallSchema).min(1).max(MAX_WALLS),
  isPresent: z.boolean(),
});

/** Client (GM) → server: show or hide a token from players. */
export const setTokenVisibilityMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  isVisibleToPlayers: z.boolean(),
});

/** Client (GM) → server: set a token's current HP. The maximum does not change here. */
export const setHitPointsMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  current: z.int().min(0),
});

/** Client (GM) → server: request a roll. The client sends an intent, not a result (SEC-03). */
export const rollMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  label: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  /** Dice engine expression: `1d20 + 5`, `2d20kh1 + 5`, `4d6kh3`… */
  expression: z.string().trim().min(1).max(MAX_EXPRESSION_LENGTH),
  visibility: tableRollVisibilitySchema,
});

/**
 * Client (player) → server: request a roll. Always public: everyone sees the result.
 * The client sends an intent, not a result (SEC-03).
 */
export const playerRollMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  label: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  expression: z.string().trim().min(1).max(MAX_EXPRESSION_LENGTH),
});

/** Stable error codes returned by table events (CODE-16). */
export const tableErrorCodeSchema = z.enum([
  "INVALID_MESSAGE",
  "UNAUTHENTICATED",
  "NOT_A_MEMBER",
  "FORBIDDEN",
  "NOT_JOINED",
  "TOKEN_NOT_FOUND",
  "OUT_OF_MAP",
  "BLOCKED_BY_WALL",
  "WALL_ON_MAP_EDGE",
  "NO_HIT_POINTS",
  "HIT_POINTS_ABOVE_MAXIMUM",
  "INVALID_DICE_NOTATION",
  "NOT_YOUR_TOKEN",
  "PLAYERS_CANNOT_MOVE",
  "NOT_ENOUGH_MOVEMENT",
  "OWNER_NOT_A_PLAYER",
  "TOO_MANY_TOKENS",
]);

export const tableErrorSchema = z.strictObject({
  code: tableErrorCodeSchema,
  message: z.string().min(1),
});

/**
 * Acknowledgment of each client → server message. For a roll, it carries the rolled result: the
 * roller receives it directly, without looking for it in the broadcast state.
 */
export const tableAckSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ok: z.literal(true), roll: tableRollSchema.optional() }),
  z.strictObject({ ok: z.literal(false), error: tableErrorSchema }),
]);

/**
 * Server → client: the connection left the table's room because its user lost access (removed
 * from the game, or no longer its GM for the GM view). Nothing more is sent to it.
 */
export const tableAccessLostSchema = z.strictObject({ error: tableErrorSchema });

export type CampaignId = z.infer<typeof campaignIdSchema>;
export type TokenId = z.infer<typeof tokenIdSchema>;
export type TableAudience = z.infer<typeof tableAudienceSchema>;
export type GridPosition = z.infer<typeof gridPositionSchema>;
export type WallOrientation = z.infer<typeof wallOrientationSchema>;
export type Wall = z.infer<typeof wallSchema>;
export type TableMap = z.infer<typeof tableMapSchema>;
export type TokenKind = z.infer<typeof tokenKindSchema>;
export type HitPoints = z.infer<typeof hitPointsSchema>;
export type TableToken = z.infer<typeof tableTokenSchema>;
export type TableRollVisibility = z.infer<typeof tableRollVisibilitySchema>;
export type TableRoll = z.infer<typeof tableRollSchema>;
export type TableRollAuthor = z.infer<typeof tableRollAuthorSchema>;
export type TableState = z.infer<typeof tableStateSchema>;
export type HealthStatus = z.infer<typeof healthStatusSchema>;
export type PlayerTokenHealth = z.infer<typeof playerTokenHealthSchema>;
export type PlayerToken = z.infer<typeof playerTokenSchema>;
export type PlayerRoll = z.infer<typeof playerRollSchema>;
export type PlayerTableView = z.infer<typeof playerTableViewSchema>;
export type TableHandshake = z.infer<typeof tableHandshakeSchema>;
export type JoinTableMessage = z.infer<typeof joinTableMessageSchema>;
export type MoveTokenMessage = z.infer<typeof moveTokenMessageSchema>;
export type SetFogMessage = z.infer<typeof setFogMessageSchema>;
export type SetWallsMessage = z.infer<typeof setWallsMessageSchema>;
export type SetTokenVisibilityMessage = z.infer<typeof setTokenVisibilityMessageSchema>;
export type SetHitPointsMessage = z.infer<typeof setHitPointsMessageSchema>;
export type RollMessage = z.infer<typeof rollMessageSchema>;
export type PlayerRollMessage = z.infer<typeof playerRollMessageSchema>;
export type TableErrorCode = z.infer<typeof tableErrorCodeSchema>;
export type TableAccessLost = z.infer<typeof tableAccessLostSchema>;
export type PlayerTokenMovement = z.infer<typeof playerTokenMovementSchema>;
export type CreateTokenMessage = z.infer<typeof createTokenMessageSchema>;
export type SetTokenOwnerMessage = z.infer<typeof setTokenOwnerMessageSchema>;
export type SetTokenSpeedMessage = z.infer<typeof setTokenSpeedMessageSchema>;
export type NewRoundMessage = z.infer<typeof newRoundMessageSchema>;
export type TableError = z.infer<typeof tableErrorSchema>;
export type TableAck = z.infer<typeof tableAckSchema>;
