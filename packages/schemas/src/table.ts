import { ABILITIES, AREA_SHAPES, MAX_EXPRESSION_LENGTH } from "@epiquest/rules";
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

const NAME_MAX_LENGTH = 120;
const NOTES_MAX_LENGTH = 2000;

export const campaignIdSchema = z.uuid();
export const tokenIdSchema = z.uuid();

/** Fastest walking speed a token may have, in feet (5 ft per cell). */
export const MAX_TOKEN_SPEED_FEET = 300;
/** Speed of a token the GM does not set, in feet: 30 ft (9 m), most characters. */
export const DEFAULT_TOKEN_SPEED_FEET = 30;

/** A walking speed in feet, by steps of 5 ft (one cell, 1.5 m). */
export const tokenSpeedSchema = z.int().min(0).max(MAX_TOKEN_SPEED_FEET).multipleOf(5);

/** Who acts at a table: an account id, or a demo user at the demo table. */
export const tableUserIdSchema = z.string().trim().min(1).max(64);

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
 * Shared edge of two neighboring cells (ADR 0004). Map bounds are checked by the action that
 * uses it: an edge on the border is rejected.
 */
export const wallEdgeSchema = z.strictObject({
  orientation: wallOrientationSchema,
  column: z.int().min(0).max(MAX_GRID_SIZE),
  row: z.int().min(0).max(MAX_GRID_SIZE),
});

/** A closed door blocks like a wall; an open one blocks nothing. */
export const doorSchema = z.strictObject({
  isOpen: z.boolean(),
});

/** Wall on an edge, possibly with a door in it. */
export const wallSchema = wallEdgeSchema.extend({
  door: doorSchema.optional(),
});

export const tableMapSchema = z.strictObject({
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  columns: z.int().min(1).max(MAX_GRID_SIZE),
  rows: z.int().min(1).max(MAX_GRID_SIZE),
  /** Empty by default: a state saved before walls existed stays valid. */
  walls: z.array(wallSchema).max(MAX_WALLS).default([]),
  /** Library map this one was copied from (ADR 0007), `null` for a map drawn on the table. */
  sourceMapId: z.uuid().nullable().default(null),
  backgroundImageId: z.uuid().nullable().default(null),
});

/** `automatic`: the server reveals what the characters see as they move (ADR 0006). */
export const fogModeSchema = z.enum(["manual", "automatic"]);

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

/** Saving throw bonus per ability ("dex": +2). Bounded well beyond any SRD creature. */
const saveBonusSchema = z.int().min(-20).max(30);
export const tokenSavesSchema = z.strictObject({
  str: saveBonusSchema,
  dex: saveBonusSchema,
  con: saveBonusSchema,
  int: saveBonusSchema,
  wis: saveBonusSchema,
  cha: saveBonusSchema,
});

/** The SRD 5.1 conditions a token can be under. */
export const TABLE_CONDITIONS = [
  "blinded",
  "charmed",
  "deafened",
  "exhaustion",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
] as const;
export const tableConditionSchema = z.enum(TABLE_CONDITIONS);

/** Longest condition duration the table counts: 10 minutes. */
export const MAX_CONDITION_ROUNDS = 100;

/** A condition with a duration, in rounds left. */
export const conditionDurationSchema = z.strictObject({
  condition: tableConditionSchema,
  rounds: z.int().min(1).max(MAX_CONDITION_ROUNDS),
});

/** Maximum number of attacks kept on a token. */
export const MAX_TOKEN_ATTACKS = 20;

/** An attack a token can make: bonus to hit and damage as a dice engine expression. */
export const tokenAttackSchema = z.strictObject({
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  attackBonus: z.int().min(-20).max(30),
  /** Dice engine expression: `1d8 + 3`. */
  damage: z.string().trim().min(1).max(MAX_EXPRESSION_LENGTH),
  /** "slashing", "fire"… Empty when unknown. */
  damageType: z.string().trim().max(40).default(""),
});

/** Token as the GM sees it. By default, a token is hidden from players (SEC-10). */
export const tableTokenSchema = z.strictObject({
  id: tokenIdSchema,
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  kind: tokenKindSchema,
  position: gridPositionSchema,
  isVisibleToPlayers: z.boolean().default(false),
  hitPoints: hitPointsSchema.nullable(),
  gmNotes: z.string().max(NOTES_MAX_LENGTH).default(""),
  /** SRD slug of the monster the token comes from, for its stat block. GM only. */
  monster: z.string().trim().min(1).max(NAME_MAX_LENGTH).nullable().default(null),
  /** Added to the d20 when the server rolls this token's initiative. GM only. */
  initiativeBonus: z.int().min(-10).max(20).default(0),
  /** Character sheet the token stands for, if any. GM only. */
  characterId: z.uuid().nullable().default(null),
  /** Armor Class targeted by attacks; `null` when unknown. GM only. */
  armorClass: z.int().min(0).max(50).nullable().default(null),
  /** Attacks this token can make. GM only. */
  attacks: z.array(tokenAttackSchema).max(MAX_TOKEN_ATTACKS).default([]),
  /** Saving throw bonuses, from the sheet or the stat block. `null`: unknown, the GM decides. */
  saves: tokenSavesSchema.nullable().default(null),
  /** Conditions the token is under. Players see those of the tokens they can see. */
  conditions: z.array(tableConditionSchema).max(TABLE_CONDITIONS.length).default([]),
  /**
   * Conditions that end on their own: rounds left, counted down at the end of the token's turns.
   * GM only. A condition missing here lasts until the GM removes it.
   */
  conditionRounds: z.array(conditionDurationSchema).max(TABLE_CONDITIONS.length).default([]),
  /** The player the GM gave the token to, who may move it; `null`: the GM's alone. */
  ownerId: tableUserIdSchema.nullable().default(null),
  /** Walking speed in feet. */
  speed: tokenSpeedSchema.default(DEFAULT_TOKEN_SPEED_FEET),
  /** Feet its owner walked since the movement was last given back (turn or "New round"). */
  movementUsed: z.int().min(0).default(0),
  /** Feet added until then, by a Dash the GM grants: the token's speed each time. */
  extraMovement: z.int().min(0).default(0),
});

/** Maximum number of tokens placed in one action. */
export const MAX_TOKENS_PER_ACTION = 20;
/** Maximum number of tokens on a table. */
export const MAX_TOKENS = 200;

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

/** Areas of effect on the map at once. */
export const MAX_TEMPLATES = 20;
/** Largest area: a 500-foot line. */
export const MAX_TEMPLATE_SIZE = 500;

/**
 * Area of effect drawn on the map (a Fireball's sphere, a Burning Hands cone…). The cells it
 * covers are computed from it with `areaCells`, never stored.
 */
export const tableTemplateSchema = z.strictObject({
  id: z.uuid(),
  label: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  shape: z.enum(AREA_SHAPES),
  origin: gridPositionSchema,
  /** Direction of a cone, cube or line: the cell it points at. Equals `origin` for a sphere. */
  toward: gridPositionSchema,
  /** Feet: radius of a sphere, length of a cone or a line, side of a cube. */
  size: z.int().min(5).max(MAX_TEMPLATE_SIZE).multipleOf(5),
  isVisibleToPlayers: z.boolean(),
});

/** Journal entries on a table, and the length of one. */
export const MAX_HANDOUTS = 30;
export const HANDOUT_MAX_LENGTH = 5000;

/**
 * A journal entry: the GM's notes, a letter the party finds, a place's description. Players see
 * it once the GM shares it.
 */
export const tableHandoutSchema = z.strictObject({
  id: z.uuid(),
  title: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  body: z.string().max(HANDOUT_MAX_LENGTH),
  isShared: z.boolean(),
});

/** Chat messages kept on the table, and the length of one. */
export const MAX_CHAT_MESSAGES = 100;
export const CHAT_MESSAGE_MAX_LENGTH = 500;

/** `everyone`: the whole table; `gm`: a whisper to the GM only, never sent to players. */
export const chatRecipientSchema = z.enum(["everyone", "gm"]);

/** A chat message. `speaker` is the token the GM speaks as ("Goblin Boss"), `null` otherwise. */
export const tableChatMessageSchema = z.strictObject({
  id: z.uuid(),
  author: tableRollAuthorSchema,
  speaker: z.string().trim().min(1).max(NAME_MAX_LENGTH).nullable(),
  text: z.string().trim().min(1).max(CHAT_MESSAGE_MAX_LENGTH),
  to: chatRecipientSchema,
  sentAt: z.iso.datetime(),
});

/** Maximum number of combatants in a table combat. */
export const MAX_COMBATANTS = 100;
/** Initiative bounds: a d20 plus a modifier stays well inside them. */
export const MIN_INITIATIVE = -20;
export const MAX_INITIATIVE = 100;

export const initiativeSchema = z.int().min(MIN_INITIATIVE).max(MAX_INITIATIVE);

/** A token taking part in the combat, with its initiative once rolled or typed. */
export const combatantSchema = z.strictObject({
  tokenId: tokenIdSchema,
  initiative: initiativeSchema.nullable(),
});

/**
 * Combat running on the table. `round` is 0 and `currentTokenId` null until the GM starts it.
 * The turn order is computed from the initiatives (`initiativeOrder`), never stored.
 */
export const tableCombatSchema = z.strictObject({
  round: z.int().min(0),
  currentTokenId: tokenIdSchema.nullable(),
  combatants: z.array(combatantSchema).max(MAX_COMBATANTS),
});

/** Full table state, GM only. `revision` increases with every change. */
export const tableStateSchema = z.strictObject({
  campaignId: campaignIdSchema,
  revision: z.int().min(0),
  map: tableMapSchema,
  tokens: z.array(tableTokenSchema).max(MAX_TOKENS),
  revealedCells: z.array(gridPositionSchema),
  fogMode: fogModeSchema.default("manual"),
  rolls: z.array(tableRollSchema).max(MAX_ROLL_HISTORY),
  /** `null` outside combat. Defaults to `null`: a state saved before combats existed stays valid. */
  combat: tableCombatSchema.nullable().default(null),
  chat: z.array(tableChatMessageSchema).max(MAX_CHAT_MESSAGES).default([]),
  templates: z.array(tableTemplateSchema).max(MAX_TEMPLATES).default([]),
  handouts: z.array(tableHandoutSchema).max(MAX_HANDOUTS).default([]),
});

/** Approximate health status of a creature, shown to players instead of HP. */
export const healthStatusSchema = z.enum(["unharmed", "wounded", "bloodied", "down"]);

/** Token health as players see it: exact for a player character, approximate otherwise. */
export const playerTokenHealthSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("exact"), current: z.int().min(0), maximum: z.int().min(1) }),
  z.strictObject({ type: z.literal("approximate"), status: healthStatusSchema }),
]);

/** A player's own token: its speed, and the feet it may still walk until given back. */
export const playerTokenMovementSchema = z.strictObject({
  speed: tokenSpeedSchema,
  left: z.int().min(0),
});

export const playerTokenSchema = z.strictObject({
  id: tokenIdSchema,
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  kind: tokenKindSchema,
  position: gridPositionSchema,
  health: playerTokenHealthSchema.nullable(),
  conditions: z.array(tableConditionSchema).max(TABLE_CONDITIONS.length),
  /** The GM gave this token to the viewer: always shown to them, with exact HP. */
  isMine: z.boolean(),
  /** Only for the viewer's own tokens; `null` for every other one. */
  movement: playerTokenMovementSchema.nullable(),
});

/** Journal entry as players see it: shared ones only, so without the sharing field. */
export const playerHandoutSchema = tableHandoutSchema.omit({ isShared: true });

/** Area of effect as players see it: only the visible ones, so without the visibility field. */
export const playerTemplateSchema = tableTemplateSchema.omit({ isVisibleToPlayers: true });

/** Chat message as players see it: messages to everyone only, so without a recipient. */
export const playerChatMessageSchema = tableChatMessageSchema.omit({ to: true });

/** Roll as players see it: public rolls only, so without a visibility field. */
export const playerRollSchema = tableRollSchema.omit({ visibility: true });

/**
 * Combat as players see it: only the combatants whose token they can see. `currentTokenId` is
 * null while a hidden combatant is acting.
 */
export const playerCombatSchema = z.strictObject({
  round: z.int().min(0),
  currentTokenId: tokenIdSchema.nullable(),
  combatants: z.array(combatantSchema).max(MAX_COMBATANTS),
});

/**
 * Background image as players get it: masked by the server outside the revealed cells. The
 * version changes with the image, to fetch it again only then.
 */
export const playerMapBackgroundSchema = z.strictObject({
  version: z.string().regex(/^[0-9a-f]{16,64}$/),
});

/** Map as players see it: no library or image ids, only the masked background. */
export const playerMapSchema = tableMapSchema
  .omit({ sourceMapId: true, backgroundImageId: true })
  .extend({ background: playerMapBackgroundSchema.nullable() });

/** Table view sent to the player room. */
export const playerTableViewSchema = z.strictObject({
  campaignId: campaignIdSchema,
  revision: z.int().min(0),
  map: playerMapSchema,
  tokens: z.array(playerTokenSchema),
  revealedCells: z.array(gridPositionSchema),
  rolls: z.array(playerRollSchema).max(MAX_ROLL_HISTORY),
  combat: playerCombatSchema.nullable(),
  chat: z.array(playerChatMessageSchema).max(MAX_CHAT_MESSAGES),
  templates: z.array(playerTemplateSchema).max(MAX_TEMPLATES),
  handouts: z.array(playerHandoutSchema).max(MAX_HANDOUTS),
  /** The game lets players walk the tokens the GM gives them (a lobby setting). */
  playersMoveTokens: z.boolean(),
});

/**
 * Demo user named when connecting to Socket.IO (handshake `auth`), accepted at the demo table only.
 * Every other game identifies the connection by its session (a cookie, or the app's token).
 */
export const tableHandshakeSchema = z.strictObject({
  userId: z.string().trim().min(1).max(64),
});

/** Socket.IO event names of the table. */
export const TABLE_EVENTS = {
  join: "table:join",
  moveToken: "table:move-token",
  /** Client (player) → server: walk one's own token. */
  moveOwnToken: "table:move-own-token",
  setTokenOwner: "table:set-token-owner",
  setTokenSpeed: "table:set-token-speed",
  /** Client (GM) → server: movement back to full, outside combat. */
  newRound: "table:new-round",
  /** Client (GM) → server: a token Dashes, its speed added to its movement left. */
  dash: "table:dash",
  setFog: "table:set-fog",
  setTokenVisibility: "table:set-token-visibility",
  setHitPoints: "table:set-hit-points",
  setWalls: "table:set-walls",
  setDoor: "table:set-door",
  setFogMode: "table:set-fog-mode",
  /** Client (GM) → server: place a library map on the table, fog reset. */
  loadMap: "table:load-map",
  roll: "table:roll",
  playerRoll: "table:player-roll",
  combat: "table:combat",
  addTokens: "table:add-tokens",
  addCharacter: "table:add-character",
  setCondition: "table:set-condition",
  chat: "table:chat",
  placeTemplate: "table:place-template",
  save: "table:save",
  saveHandout: "table:save-handout",
  saveSnapshot: "table:save-snapshot",
  listSnapshots: "table:list-snapshots",
  restoreSnapshot: "table:restore-snapshot",
  deleteSnapshot: "table:delete-snapshot",
  removeHandout: "table:remove-handout",
  /** Client → server: point at a cell for the whole table. */
  ping: "table:ping",
  /** Server → both rooms: someone points at a cell. Never stored. */
  pinged: "table:pinged",
  removeTemplate: "table:remove-template",
  attack: "table:attack",
  removeToken: "table:remove-token",
  rollInitiative: "table:roll-initiative",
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

/** Client (GM) → server: open or close the door already on an edge. */
export const setDoorMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  edge: wallEdgeSchema,
  isOpen: z.boolean(),
});

/** Client (GM) → server: reveal cells by hand, or let the characters' sight do it. */
export const setFogModeMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  mode: fogModeSchema,
});

export const loadMapMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  mapId: z.uuid(),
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

/** A token to place: the server gives it its id. */
export const newTokenSchema = tableTokenSchema.omit({
  id: true,
  movementUsed: true,
  extraMovement: true,
});

/** Client (GM) → server: place tokens on the map, for example monsters from the bestiary. */
export const addTokensMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokens: z.array(newTokenSchema).min(1).max(MAX_TOKENS_PER_ACTION),
});

/**
 * Client (GM) → server: put a character on the map. The server reads the sheet itself (name, hit
 * points, Armor Class, initiative, attacks): the client only names the character (SEC-03).
 */
export const addCharacterMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  characterId: z.uuid(),
  position: gridPositionSchema,
});

export const attackModeSchema = z.enum(["normal", "advantage", "disadvantage"]);

/**
 * Client (GM) → server: one token attacks another with one of its attacks. The server rolls the
 * attack against the target's Armor Class, then the damage on a hit, and applies it if asked.
 */
export const attackMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  attackerId: tokenIdSchema,
  attackIndex: z
    .int()
    .min(0)
    .max(MAX_TOKEN_ATTACKS - 1),
  targetId: tokenIdSchema,
  mode: attackModeSchema,
  /** Asked visibility; the roll is secret anyway when the attacker or the target is hidden. */
  visibility: tableRollVisibilitySchema,
  applyDamage: z.boolean(),
});

/** What an attack did, returned to the GM who asked for it. */
export const attackOutcomeSchema = z.strictObject({
  /** `null` when the target's Armor Class is unknown: the GM decides. */
  isHit: z.boolean().nullable(),
  isCritical: z.boolean(),
  /** The d20 mode rolled: the GM's choice combined with the conditions. */
  mode: attackModeSchema,
  /** Conditions that changed the roll: "target prone, within 5 ft", "attacker poisoned". */
  reasons: z.array(z.string().max(80)).max(20),
  attackRoll: tableRollSchema,
  damageRoll: tableRollSchema.nullable(),
  /** Hit points taken from the target, when the damage was applied. */
  damageApplied: z.int().min(0).nullable(),
  targetArmorClass: z.int().nullable(),
});

/** Tokens one saving throw can cover: a Fireball on a crowd. */
export const MAX_SAVE_TARGETS = 50;

/**
 * Client (GM) → server: the listed tokens make a saving throw against a DC (a Fireball, a trap).
 * The damage, if any, is rolled once for all of them (5e rules).
 */
export const saveMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  label: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  tokenIds: z
    .array(tokenIdSchema)
    .min(1)
    .max(MAX_SAVE_TARGETS)
    .refine((ids) => new Set(ids).size === ids.length, "Each token once"),
  ability: z.enum(ABILITIES),
  dc: z.int().min(1).max(40),
  /** Damage on a failed save (`8d6`), or `null` for a save without damage. */
  damage: z.string().trim().min(1).max(MAX_EXPRESSION_LENGTH).nullable(),
  damageType: z.string().trim().max(40).default(""),
  /** On a success: half the damage (Fireball) or none. */
  onSuccess: z.enum(["half", "none"]),
  applyDamage: z.boolean(),
  visibility: tableRollVisibilitySchema,
});

/** One token's saving throw, returned to the GM. */
export const saveResultSchema = z.strictObject({
  tokenId: tokenIdSchema,
  total: z.int(),
  isSuccess: z.boolean(),
  /** Damage the token takes (after halving), `null` without damage. */
  damage: z.int().min(0).nullable(),
  /** Hit points actually taken, when the damage was applied. */
  damageApplied: z.int().min(0).nullable(),
  /** `false` when the token's bonus was unknown and counted as +0. */
  isBonusKnown: z.boolean(),
  /** Failed without a roll (a stunned creature's Dexterity save): `total` is then 0. */
  isAutomaticFailure: z.boolean(),
  /** The d20 mode rolled, from the token's conditions. */
  mode: attackModeSchema,
  reasons: z.array(z.string().max(80)).max(20),
});

export const saveOutcomeSchema = z.strictObject({
  damageRoll: tableRollSchema.nullable(),
  results: z.array(saveResultSchema),
});

/** Client (GM) → server: write a journal entry; with an `id`, replace that entry. */
export const saveHandoutMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  handout: tableHandoutSchema.partial({ id: true }),
});

/** Client (GM) → server: delete a journal entry. */
export const removeHandoutMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  handoutId: z.uuid(),
});

/** Save points kept per campaign. */
export const MAX_SNAPSHOTS = 20;

/** A save point as listed to the GM (its state stays on the server until restored). */
export const tableSnapshotSummarySchema = z.strictObject({
  id: z.uuid(),
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  createdAt: z.iso.datetime({ offset: true }),
});

/** Client (GM) → server: save the table as it is now, under a name. */
export const saveSnapshotMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
});

/** Client (GM) → server: list the save points (ack `snapshots`). */
export const listSnapshotsMessageSchema = z.strictObject({ campaignId: campaignIdSchema });

/** Client (GM) → server: go back to a save point, or delete one. */
export const snapshotMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  snapshotId: z.uuid(),
});

/** Client (GM or player) → server: point at a cell for the whole table. */
export const pingMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  position: gridPositionSchema,
});

/** Server → GM and players: who points at which cell. Short-lived, never in the state. */
export const tablePingSchema = z.strictObject({
  id: z.uuid(),
  position: gridPositionSchema,
  author: tableRollAuthorSchema,
});

/** Client (GM) → server: draw an area of effect on the map. The server gives it its id. */
export const placeTemplateMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  template: tableTemplateSchema.omit({ id: true }),
});

/** Client (GM) → server: erase an area of effect. */
export const removeTemplateMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  templateId: z.uuid(),
});

/**
 * Client (GM or player) → server: a chat message. Only the GM may speak as a token
 * (`speakerTokenId`).
 */
export const chatMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  text: z.string().trim().min(1).max(CHAT_MESSAGE_MAX_LENGTH),
  to: chatRecipientSchema.default("everyone"),
  speakerTokenId: tokenIdSchema.nullable().default(null),
});

/** Client (GM) → server: put a token under a condition, or end it. */
export const setConditionMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  condition: tableConditionSchema,
  isActive: z.boolean(),
  /** For an added condition: rounds it lasts, or `null` until removed. */
  rounds: z.int().min(1).max(MAX_CONDITION_ROUNDS).nullable().default(null),
});

/**
 * Client (player) → server: walk one's own token, when the game lets players move their tokens.
 * Walls and closed doors block; the walk costs 5 ft a cell, diagonals included, from what is left
 * of the token's movement. In combat, only during the token's turn.
 */
export const moveOwnTokenMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  position: gridPositionSchema,
});

/** Client (GM) → server: give a token to a player of the game, or take it back (`null`). */
export const setTokenOwnerMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  ownerId: tableUserIdSchema.nullable(),
});

/** Client (GM) → server: change a token's walking speed, in feet. */
export const setTokenSpeedMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  speed: tokenSpeedSchema,
});

/**
 * Client (GM) → server: give movement back to full, to every token or to one. In combat, each
 * token gets it back at the start of its turn on its own.
 */
export const newRoundMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema.optional(),
});

/** Client (GM) → server: the token takes the Dash action (or bonus action): its speed again. */
export const dashMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
});

/** Client (GM) → server: take a token off the map (and out of the combat). */
export const removeTokenMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
});

/** What the GM can do to the combat, besides rolling initiative. */
export const combatActionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("add"),
    tokenIds: z.array(tokenIdSchema).min(1).max(MAX_COMBATANTS),
  }),
  z.strictObject({ type: z.literal("remove"), tokenId: tokenIdSchema }),
  z.strictObject({
    type: z.literal("set-initiative"),
    tokenId: tokenIdSchema,
    initiative: initiativeSchema,
  }),
  z.strictObject({ type: z.literal("start") }),
  z.strictObject({ type: z.literal("next") }),
  z.strictObject({ type: z.literal("previous") }),
  z.strictObject({ type: z.literal("end") }),
]);

/** Client (GM) → server: change the combat. */
export const combatMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  action: combatActionSchema,
});

/**
 * Client (GM) → server: roll a combatant's initiative, `1d20 + modifier`, on the server
 * (SEC-02). The roll goes to the history, secret when the token is hidden from players.
 */
export const rollInitiativeMessageSchema = z.strictObject({
  campaignId: campaignIdSchema,
  tokenId: tokenIdSchema,
  modifier: z.int().min(-10).max(20),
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
  "DOOR_NOT_FOUND",
  "MAP_NOT_FOUND",
  "NO_HIT_POINTS",
  "HIT_POINTS_ABOVE_MAXIMUM",
  "INVALID_DICE_NOTATION",
  "NO_COMBAT",
  "NOT_A_COMBATANT",
  "MISSING_INITIATIVE",
  "COMBAT_NOT_STARTED",
  "TOO_MANY_TOKENS",
  "TOO_MANY_TEMPLATES",
  "TOO_FAST",
  "TOO_MANY_HANDOUTS",
  "TOO_MANY_SNAPSHOTS",
  "SNAPSHOT_NOT_FOUND",
  "STORAGE_UNAVAILABLE",
  "HANDOUT_NOT_FOUND",
  "TEMPLATE_NOT_FOUND",
  "CHARACTER_NOT_FOUND",
  "NO_SUCH_ATTACK",
  "NOT_YOUR_TOKEN",
  "PLAYERS_CANNOT_MOVE",
  "NOT_YOUR_TURN",
  "NOT_ENOUGH_MOVEMENT",
  "OWNER_NOT_A_PLAYER",
  "TOKEN_CANNOT_MOVE",
  "CELL_IN_FOG",
]);

export const tableErrorSchema = z.strictObject({
  code: tableErrorCodeSchema,
  message: z.string().min(1),
});

/**
 * Server → client: the connection left the table's room because its user lost access (removed
 * from the game, or no longer its GM for the GM view). Nothing more is sent to it.
 */
export const tableAccessLostSchema = z.strictObject({ error: tableErrorSchema });

/**
 * Acknowledgment of each client → server message. For a roll, it carries the rolled result: the
 * roller receives it directly, without looking for it in the broadcast state.
 */
export const tableAckSchema = z.discriminatedUnion("ok", [
  z.strictObject({
    ok: z.literal(true),
    roll: tableRollSchema.optional(),
    /** Ids given to the tokens just placed, in the order they were sent. */
    tokenIds: z.array(tokenIdSchema).optional(),
    /** The campaign's save points, newest first. */
    snapshots: z.array(tableSnapshotSummarySchema).optional(),
    /** Id of the save point just made. */
    snapshotId: z.uuid().optional(),
    /** Id of the journal entry just written. */
    handoutId: z.uuid().optional(),
    /** Id given to the area of effect just drawn. */
    templateId: z.uuid().optional(),
    /** For an attack: what happened. */
    attack: attackOutcomeSchema.optional(),
    /** For a saving throw: each token's result. */
    save: saveOutcomeSchema.optional(),
  }),
  z.strictObject({ ok: z.literal(false), error: tableErrorSchema }),
]);

export type CampaignId = z.infer<typeof campaignIdSchema>;
export type TokenId = z.infer<typeof tokenIdSchema>;
export type TableAudience = z.infer<typeof tableAudienceSchema>;
export type GridPosition = z.infer<typeof gridPositionSchema>;
export type WallOrientation = z.infer<typeof wallOrientationSchema>;
export type WallEdge = z.infer<typeof wallEdgeSchema>;
export type Door = z.infer<typeof doorSchema>;
export type Wall = z.infer<typeof wallSchema>;
export type TableMap = z.infer<typeof tableMapSchema>;
export type FogMode = z.infer<typeof fogModeSchema>;
export type PlayerMapBackground = z.infer<typeof playerMapBackgroundSchema>;
export type PlayerMap = z.infer<typeof playerMapSchema>;
export type TokenKind = z.infer<typeof tokenKindSchema>;
export type HitPoints = z.infer<typeof hitPointsSchema>;
export type TableToken = z.infer<typeof tableTokenSchema>;
export type TableRollVisibility = z.infer<typeof tableRollVisibilitySchema>;
export type TableRoll = z.infer<typeof tableRollSchema>;
export type TableRollAuthor = z.infer<typeof tableRollAuthorSchema>;
export type TableSnapshotSummary = z.infer<typeof tableSnapshotSummarySchema>;
export type TableHandout = z.infer<typeof tableHandoutSchema>;
export type PlayerHandout = z.infer<typeof playerHandoutSchema>;
export type TablePing = z.infer<typeof tablePingSchema>;
export type TokenSaves = z.infer<typeof tokenSavesSchema>;
export type SaveMessage = z.infer<typeof saveMessageSchema>;
export type SaveResult = z.infer<typeof saveResultSchema>;
export type SaveOutcome = z.infer<typeof saveOutcomeSchema>;
export type TableTemplate = z.infer<typeof tableTemplateSchema>;
export type PlayerTemplate = z.infer<typeof playerTemplateSchema>;
export type PlaceTemplateMessage = z.infer<typeof placeTemplateMessageSchema>;
export type ChatRecipient = z.infer<typeof chatRecipientSchema>;
export type TableChatMessage = z.infer<typeof tableChatMessageSchema>;
export type PlayerChatMessage = z.infer<typeof playerChatMessageSchema>;
export type ChatMessage = z.input<typeof chatMessageSchema>;
export type TableCondition = z.infer<typeof tableConditionSchema>;
export type ConditionDuration = z.infer<typeof conditionDurationSchema>;
export type SetConditionMessage = z.infer<typeof setConditionMessageSchema>;
export type TokenAttack = z.infer<typeof tokenAttackSchema>;
export type AddCharacterMessage = z.infer<typeof addCharacterMessageSchema>;
export type AttackMode = z.infer<typeof attackModeSchema>;
export type AttackMessage = z.infer<typeof attackMessageSchema>;
export type AttackOutcome = z.infer<typeof attackOutcomeSchema>;
export type NewToken = z.infer<typeof newTokenSchema>;
export type AddTokensMessage = z.infer<typeof addTokensMessageSchema>;
export type RemoveTokenMessage = z.infer<typeof removeTokenMessageSchema>;
export type Combatant = z.infer<typeof combatantSchema>;
export type TableCombat = z.infer<typeof tableCombatSchema>;
export type PlayerCombat = z.infer<typeof playerCombatSchema>;
export type CombatAction = z.infer<typeof combatActionSchema>;
export type CombatMessage = z.infer<typeof combatMessageSchema>;
export type RollInitiativeMessage = z.infer<typeof rollInitiativeMessageSchema>;
export type TableState = z.infer<typeof tableStateSchema>;
export type HealthStatus = z.infer<typeof healthStatusSchema>;
export type PlayerTokenHealth = z.infer<typeof playerTokenHealthSchema>;
export type PlayerToken = z.infer<typeof playerTokenSchema>;
export type PlayerRoll = z.infer<typeof playerRollSchema>;
export type PlayerTableView = z.infer<typeof playerTableViewSchema>;
export type TableHandshake = z.infer<typeof tableHandshakeSchema>;
export type JoinTableMessage = z.infer<typeof joinTableMessageSchema>;
export type MoveTokenMessage = z.infer<typeof moveTokenMessageSchema>;
export type MoveOwnTokenMessage = z.infer<typeof moveOwnTokenMessageSchema>;
export type SetTokenOwnerMessage = z.infer<typeof setTokenOwnerMessageSchema>;
export type SetTokenSpeedMessage = z.infer<typeof setTokenSpeedMessageSchema>;
export type NewRoundMessage = z.infer<typeof newRoundMessageSchema>;
export type DashMessage = z.infer<typeof dashMessageSchema>;
export type PlayerTokenMovement = z.infer<typeof playerTokenMovementSchema>;
export type SetFogMessage = z.infer<typeof setFogMessageSchema>;
export type SetWallsMessage = z.infer<typeof setWallsMessageSchema>;
export type SetDoorMessage = z.infer<typeof setDoorMessageSchema>;
export type SetFogModeMessage = z.infer<typeof setFogModeMessageSchema>;
export type LoadMapMessage = z.infer<typeof loadMapMessageSchema>;
export type SetTokenVisibilityMessage = z.infer<typeof setTokenVisibilityMessageSchema>;
export type SetHitPointsMessage = z.infer<typeof setHitPointsMessageSchema>;
export type RollMessage = z.infer<typeof rollMessageSchema>;
export type PlayerRollMessage = z.infer<typeof playerRollMessageSchema>;
export type TableErrorCode = z.infer<typeof tableErrorCodeSchema>;
export type TableAccessLost = z.infer<typeof tableAccessLostSchema>;
export type TableError = z.infer<typeof tableErrorSchema>;
export type TableAck = z.infer<typeof tableAckSchema>;
