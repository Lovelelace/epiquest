import {
  addCharacterMessageSchema,
  addTokensMessageSchema,
  attackMessageSchema,
  combatMessageSchema,
  MAX_INITIATIVE,
  MIN_INITIATIVE,
  joinTableMessageSchema,
  removeTokenMessageSchema,
  setConditionMessageSchema,
  chatMessageSchema,
  placeTemplateMessageSchema,
  saveMessageSchema,
  pingMessageSchema,
  saveHandoutMessageSchema,
  saveSnapshotMessageSchema,
  listSnapshotsMessageSchema,
  snapshotMessageSchema,
  tableStateSchema,
  MAX_SNAPSHOTS,
  removeHandoutMessageSchema,
  type TablePing,
  type SaveOutcome,
  removeTemplateMessageSchema,
  rollInitiativeMessageSchema,
  moveTokenMessageSchema,
  moveOwnTokenMessageSchema,
  setTokenOwnerMessageSchema,
  setTokenSpeedMessageSchema,
  newRoundMessageSchema,
  dashMessageSchema,
  playerRollMessageSchema,
  rollMessageSchema,
  setFogMessageSchema,
  setHitPointsMessageSchema,
  setTokenVisibilityMessageSchema,
  setWallsMessageSchema,
  setDoorMessageSchema,
  setFogModeMessageSchema,
  loadMapMessageSchema,
  TABLE_EVENTS,
  tableHandshakeSchema,
  type CampaignId,
  type PlayerTableView,
  type AttackOutcome,
  type TableAccessLost,
  type TableAck,
  type TableAudience,
  type TableRoll,
  type TableRollVisibility,
  type TableState,
} from "@epiquest/schemas";
import { Inject, Logger, type OnModuleDestroy } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayInit,
} from "@nestjs/websockets";
import { randomUUID } from "node:crypto";
import type { DefaultEventsMap, Server, Socket } from "socket.io";
import {
  CAMPAIGN_MEMBERSHIP,
  DEMO_CAMPAIGN_ID,
  isDemoUser,
  type CampaignMembership,
} from "./campaign-membership.js";
import { TABLE_ACCOUNTS, type TableAccounts } from "./table-accounts.js";
import { CHARACTER_SHEETS, hitPointChanges, type CharacterSheets } from "./character-sheets.js";
import { resolveAttack } from "./table-attacks.js";
import { resolveSave } from "./table-saves.js";
import { createNewTableState } from "./new-table.js";
import { TABLE_SNAPSHOTS, type TableSnapshots } from "./table-snapshots.js";
import { DICE_ROLLER, type DiceRoller } from "./dice-roller.js";
import { TABLE_MAPS, type TableMaps } from "./table-maps.js";
import { revealSight } from "./auto-fog.js";
import { projectForPlayers } from "./project-for-players.js";
import {
  addTokens,
  appendRoll,
  moveToken,
  moveOwnToken,
  releaseCharacterTokens,
  setTokenOwner,
  setTokenSpeed,
  newRound,
  dash,
  appendChat,
  removeHandout,
  saveHandout,
  placeTemplate,
  removeTemplate,
  removeToken,
  setCondition,
  setFog,
  setHitPoints,
  setTokenVisibility,
  setWalls,
  setDoor,
  setFogMode,
  loadMap,
  type ActionResult,
} from "./table-actions.js";
import { applyCombatAction, setInitiative } from "./table-combat.js";
import { TABLE_OK, tableError } from "./table-errors.js";
import { tableRoom } from "./table-rooms.js";
import { TABLE_STATE_STORE, type TableStateStore } from "./table-state.store.js";

/** What the server remembers about a connection. None of this comes from the client unvalidated. */
export interface TableSocketData {
  /** Account of the session sent with the handshake. */
  accountId?: string;
  /** Demo user named by the client (`auth.userId`): accepted at the demo table only. */
  demoUserId?: string;
  /** Who acts at the joined table: the account, or the demo user at the demo table. */
  userId?: string;
  table?: { campaignId: CampaignId; audience: TableAudience };
  /** Time of this connection's last ping, to keep pings from flooding the table. */
  lastPingAt?: number;
}

/** Who can perform an action: the GM only, or any member of the campaign. */
type Allowed = "gm" | "member";

/** What the gateway needs from a zod schema, without depending on zod directly. */
interface MessageSchema<Message> {
  safeParse(input: unknown): { success: true; data: Message } | { success: false };
}

export type TableSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  TableSocketData
>;

/**
 * Table gateway: puts each connection in the room for its campaign and its audience.
 * The GM can open the players' room (second window); there they only receive the projected
 * view. A player can never enter the GM's room (SEC-07).
 */
@WebSocketGateway()
export class TableGateway
  implements OnGatewayInit<Server>, OnGatewayConnection<TableSocket>, OnModuleDestroy
{
  @WebSocketServer() readonly server!: Server; // provided by Nest after initialization
  private readonly logger = new Logger(TableGateway.name);
  /** Each connection's session lookup: a message may arrive before it has finished. */
  private readonly identified = new WeakMap<TableSocket, Promise<void>>();
  private stopListening: (() => void) | undefined;
  /** Writes to character sheets, chained so that they apply in the order of the table. */
  private sheetWrites: Promise<void> = Promise.resolve();

  constructor(
    @Inject(CAMPAIGN_MEMBERSHIP) private readonly membership: CampaignMembership,
    @Inject(TABLE_STATE_STORE) private readonly store: TableStateStore,
    @Inject(DICE_ROLLER) private readonly diceRoller: DiceRoller,
    @Inject(CHARACTER_SHEETS) private readonly sheets: CharacterSheets,
    @Inject(TABLE_SNAPSHOTS) private readonly snapshots: TableSnapshots,
    @Inject(TABLE_ACCOUNTS) private readonly accounts: TableAccounts,
    @Inject(TABLE_MAPS) private readonly maps: TableMaps,
  ) {}

  afterInit(): void {
    // Someone removed, or no longer GM, leaves the rooms they may no longer be in.
    this.stopListening = this.accounts.onMembersChanged((campaignId) => {
      void this.recheckAccess(campaignId);
    });
  }

  onModuleDestroy(): void {
    this.stopListening?.();
  }

  /**
   * Identity: the account of the session, from the web's cookie or the app's token (ADR 0005). The demo users named by the client
   * are kept apart, and only ever count at the demo table.
   */
  handleConnection(client: TableSocket): Promise<void> {
    const handshake = tableHandshakeSchema.safeParse(client.handshake.auth);
    if (handshake.success && isDemoUser(handshake.data.userId))
      client.data.demoUserId = handshake.data.userId;
    const lookup = this.accounts
      .accountIdOf(client.handshake)
      .then((accountId) => {
        if (accountId !== null) client.data.accountId = accountId;
      })
      .catch((error: unknown) => {
        this.logger.warn(`Connection ${client.id}: session not read (${String(error)})`);
      });
    this.identified.set(client, lookup);
    return lookup;
  }

  @SubscribeMessage(TABLE_EVENTS.join)
  async join(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    const message = joinTableMessageSchema.safeParse(body);
    if (!message.success) return tableError("INVALID_MESSAGE");
    await this.identified.get(client);
    const { campaignId, audience } = message.data;
    const userId = campaignId === DEMO_CAMPAIGN_ID ? client.data.demoUserId : client.data.accountId;
    if (userId === undefined) return tableError("UNAUTHENTICATED");

    await this.membership.load(campaignId);
    const role = this.membership.roleOf(userId, campaignId);
    if (role === null) return tableError("NOT_A_MEMBER");
    // A campaign without a table yet (just created) gets an empty one at its first connection.
    let state = this.store.get(campaignId);
    if (state === undefined) {
      state = createNewTableState(campaignId);
      this.store.save(state);
      this.logger.log(`New table for campaign ${campaignId}`);
    }
    this.releaseOrphanTokens(campaignId);
    if (audience === "gm" && role !== "gm") return tableError("FORBIDDEN");

    await this.leaveCurrentTable(client);
    const room = tableRoom(campaignId, audience);
    client.data.table = { campaignId, audience };
    client.data.userId = userId;
    await client.join(room);
    // The members may have changed while joining (a player removed): check again once in the
    // room, so that either this check or `recheckAccess` sees the socket with the latest members.
    const roleNow = this.membership.roleOf(userId, campaignId);
    if (roleNow === null || (audience === "gm" && roleNow !== "gm")) {
      await client.leave(room);
      delete client.data.table;
      return tableError(roleNow === null ? "NOT_A_MEMBER" : "FORBIDDEN");
    }
    this.logger.debug(`Connection ${client.id}: room ${tableRoom(campaignId, audience)}`);

    if (audience === "gm") client.emit(TABLE_EVENTS.gmState, state);
    else client.emit(TABLE_EVENTS.playerView, this.playerView(state, userId));
    return TABLE_OK;
  }

  @SubscribeMessage(TABLE_EVENTS.moveToken)
  moveToken(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, moveTokenMessageSchema, (state, message) =>
      moveToken(state, message.tokenId, message.position),
    );
  }

  /**
   * A player walks a token the GM gave them, if the game allows it (lobby setting): walls, the
   * movement left and, in combat, the token's turn apply. The GM moves with `moveToken`, freely.
   */
  @SubscribeMessage(TABLE_EVENTS.moveOwnToken)
  moveOwnToken(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runAction(
      client,
      body,
      moveOwnTokenMessageSchema,
      "member",
      (state, msg, userId) => {
        if (!this.membership.playersMoveTokens(msg.campaignId)) {
          return { ok: false, code: "PLAYERS_CANNOT_MOVE" };
        }
        const token = state.tokens.find((candidate) => candidate.id === msg.tokenId);
        if (token === undefined) return { ok: false, code: "TOKEN_NOT_FOUND" };
        if (token.ownerId !== userId) return { ok: false, code: "NOT_YOUR_TOKEN" };
        if (!isTokensTurn(state, token.id)) return { ok: false, code: "NOT_YOUR_TURN" };
        return moveOwnToken(state, msg.tokenId, msg.position, userId);
      },
    );
  }

  /** The GM gives a token to a player of the game, or takes it back. */
  @SubscribeMessage(TABLE_EVENTS.setTokenOwner)
  setTokenOwner(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setTokenOwnerMessageSchema, (state, msg) =>
      this.isPlayerOrNobody(msg.ownerId, msg.campaignId)
        ? setTokenOwner(state, msg.tokenId, msg.ownerId)
        : { ok: false, code: "OWNER_NOT_A_PLAYER" },
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setTokenSpeed)
  setTokenSpeed(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setTokenSpeedMessageSchema, (state, msg) =>
      setTokenSpeed(state, msg.tokenId, msg.speed),
    );
  }

  /** The GM gives movement back to full, to every token or to one ("New round"). */
  @SubscribeMessage(TABLE_EVENTS.newRound)
  newRound(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, newRoundMessageSchema, (state, msg) =>
      newRound(state, msg.tokenId),
    );
  }

  /** The GM grants a Dash: the token's speed is added to its movement left. */
  @SubscribeMessage(TABLE_EVENTS.dash)
  dash(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, dashMessageSchema, (state, msg) =>
      dash(state, msg.tokenId),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setFog)
  setFog(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setFogMessageSchema, (state, message) =>
      setFog(state, message.cells, message.isRevealed),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setWalls)
  setWalls(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setWallsMessageSchema, (state, message) =>
      setWalls(state, message.walls, message.isPresent),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setDoor)
  setDoor(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setDoorMessageSchema, (state, message) =>
      setDoor(state, message.edge, message.isOpen),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setFogMode)
  setFogMode(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setFogModeMessageSchema, (state, message) =>
      setFogMode(state, message.mode),
    );
  }

  /** Places a library map for everyone at the table: fog and areas start over. */
  @SubscribeMessage(TABLE_EVENTS.loadMap)
  async loadMap(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    const checked = this.checkGm(client, body, loadMapMessageSchema);
    if (!checked.ok) return checked.ack;
    const { campaignId, mapId } = checked.message;
    return this.withStorage(async () => {
      const map = await this.maps.findMap(campaignId, mapId);
      if (map === null) return tableError("MAP_NOT_FOUND");
      // Read the current state after waiting for the database: it may have changed meanwhile.
      const current = this.store.get(campaignId);
      if (current === undefined) return tableError("NOT_JOINED");
      const result = loadMap(current, map);
      if (!result.ok) return tableError(result.code, result.message);
      this.commit(current, result.state);
      return TABLE_OK;
    });
  }

  @SubscribeMessage(TABLE_EVENTS.setTokenVisibility)
  setTokenVisibility(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): TableAck {
    return this.runGmAction(client, body, setTokenVisibilityMessageSchema, (state, message) =>
      setTokenVisibility(state, message.tokenId, message.isVisibleToPlayers),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setHitPoints)
  setHitPoints(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setHitPointsMessageSchema, (state, message) =>
      setHitPoints(state, message.tokenId, message.current),
    );
  }

  /** Places tokens (monsters from the bestiary…); the ids the server gave come back in the ack. */
  @SubscribeMessage(TABLE_EVENTS.addTokens)
  addTokens(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    let tokenIds: string[] = [];
    const ack = this.runGmAction(client, body, addTokensMessageSchema, (state, message) => {
      if (
        !message.tokens.every((token) => this.isPlayerOrNobody(token.ownerId, message.campaignId))
      )
        return { ok: false, code: "OWNER_NOT_A_PLAYER" };
      const tokens = message.tokens.map((token) => ({
        ...token,
        id: randomUUID(),
        movementUsed: 0,
        extraMovement: 0,
      }));
      tokenIds = tokens.map((token) => token.id);
      return addTokens(state, tokens);
    });
    return ack.ok ? { ok: true, tokenIds } : ack;
  }

  /**
   * Puts a character on the map from its sheet, read here on the server: name, hit points, Armor
   * Class, initiative bonus and attacks cannot be made up by the client (SEC-03).
   */
  @SubscribeMessage(TABLE_EVENTS.addCharacter)
  async addCharacter(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    const parsed = addCharacterMessageSchema.safeParse(body);
    if (!parsed.success) return tableError("INVALID_MESSAGE");
    // The GM first: a refusal must not tell whether the character is in the game, and the sheet
    // is only read for a request that will be kept.
    const denied = this.deniedAction(client, parsed.data.campaignId, "gm");
    if (denied !== null) return denied;
    const sheet = await this.sheets.find(parsed.data.campaignId, parsed.data.characterId);
    if (sheet === null) return tableError("CHARACTER_NOT_FOUND");
    const tokenId = randomUUID();
    const ack = this.runGmAction(client, parsed.data, addCharacterMessageSchema, (state, message) =>
      addTokens(state, [
        {
          id: tokenId,
          name: sheet.name,
          kind: "character",
          position: message.position,
          isVisibleToPlayers: true,
          hitPoints: sheet.hitPoints,
          gmNotes: "",
          monster: null,
          initiativeBonus: sheet.initiativeBonus,
          characterId: sheet.id,
          armorClass: sheet.armorClass,
          attacks: sheet.attacks,
          conditions: [],
          conditionRounds: [],
          saves: sheet.saves,
          ownerId: sheet.ownerId,
          speed: sheet.speed,
          movementUsed: 0,
          extraMovement: 0,
        },
      ]),
    );
    return ack.ok ? { ok: true, tokenIds: [tokenId] } : ack;
  }

  /** A token attacks another: attack and damage rolled here (SEC-02), damage applied if asked. */
  @SubscribeMessage(TABLE_EVENTS.attack)
  attack(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    let outcome: AttackOutcome | undefined;
    const ack = this.runAction(
      client,
      body,
      attackMessageSchema,
      "gm",
      (state, message, userId) => {
        const result = resolveAttack(state, message, {
          roll: (expression) => this.diceRoller.roll(expression),
          newId: randomUUID,
          author: {
            id: userId,
            name: this.membership.nameOf(userId, message.campaignId) ?? userId,
          },
          now: () => new Date().toISOString(),
        });
        outcome = result.outcome;
        return result;
      },
    );
    return ack.ok && outcome !== undefined ? { ok: true, attack: outcome } : ack;
  }

  @SubscribeMessage(TABLE_EVENTS.save)
  save(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    let outcome: SaveOutcome | undefined;
    const ack = this.runAction(client, body, saveMessageSchema, "gm", (state, message, userId) => {
      const result = resolveSave(state, message, {
        roll: (expression) => this.diceRoller.roll(expression),
        newId: randomUUID,
        author: { id: userId, name: this.membership.nameOf(userId, message.campaignId) ?? userId },
        now: () => new Date().toISOString(),
      });
      outcome = result.outcome;
      return result;
    });
    return ack.ok && outcome !== undefined ? { ok: true, save: outcome } : ack;
  }

  /**
   * A ping: someone points at a cell, for the GM and the players. Nothing is stored and the
   * revision does not change. One ping per connection every `PING_INTERVAL_MS`.
   */
  @SubscribeMessage(TABLE_EVENTS.ping)
  ping(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    const parsed = pingMessageSchema.safeParse(body);
    if (!parsed.success) return tableError("INVALID_MESSAGE");
    const { campaignId, position } = parsed.data;
    const { table, userId } = client.data;
    if (table === undefined || userId === undefined || table.campaignId !== campaignId) {
      return tableError("NOT_JOINED");
    }
    if (this.membership.roleOf(userId, campaignId) === null) return tableError("NOT_A_MEMBER");
    const state = this.store.get(campaignId);
    if (state === undefined) return tableError("NOT_JOINED");
    if (position.column >= state.map.columns || position.row >= state.map.rows) {
      return tableError("OUT_OF_MAP");
    }
    const now = Date.now();
    if (client.data.lastPingAt !== undefined && now - client.data.lastPingAt < PING_INTERVAL_MS) {
      return tableError("TOO_FAST");
    }
    client.data.lastPingAt = now;
    const ping: TablePing = {
      id: randomUUID(),
      position,
      author: { id: userId, name: this.membership.nameOf(userId, campaignId) ?? userId },
    };
    this.server
      .to([tableRoom(campaignId, "gm"), tableRoom(campaignId, "players")])
      .emit(TABLE_EVENTS.pinged, ping);
    return TABLE_OK;
  }

  /** Save point: a copy of the table as it is now, under a name. */
  @SubscribeMessage(TABLE_EVENTS.saveSnapshot)
  async saveSnapshot(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    const checked = this.checkGm(client, body, saveSnapshotMessageSchema);
    if (!checked.ok) return checked.ack;
    const { campaignId, name } = checked.message;
    return this.withStorage(async () => {
      if ((await this.snapshots.count(campaignId)) >= MAX_SNAPSHOTS) {
        return tableError("TOO_MANY_SNAPSHOTS");
      }
      const snapshotId = await this.snapshots.create(name, checked.state);
      return { ok: true, snapshotId };
    });
  }

  @SubscribeMessage(TABLE_EVENTS.listSnapshots)
  async listSnapshots(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    const checked = this.checkGm(client, body, listSnapshotsMessageSchema);
    if (!checked.ok) return checked.ack;
    return this.withStorage(async () => ({
      ok: true,
      snapshots: await this.snapshots.list(checked.message.campaignId),
    }));
  }

  /**
   * Goes back to a save point, for everyone at the table. The revision keeps increasing so that
   * every screen takes the restored state. Character sheets are left as they are: they keep
   * their own history.
   */
  @SubscribeMessage(TABLE_EVENTS.restoreSnapshot)
  async restoreSnapshot(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    const checked = this.checkGm(client, body, snapshotMessageSchema);
    if (!checked.ok) return checked.ack;
    const { campaignId, snapshotId } = checked.message;
    return this.withStorage(async () => {
      const stored = await this.snapshots.stateOf(campaignId, snapshotId);
      if (stored === null) return tableError("SNAPSHOT_NOT_FOUND");
      const parsed = tableStateSchema.safeParse(stored);
      if (!parsed.success)
        return tableError("SNAPSHOT_NOT_FOUND", "This save point can no longer be read.");
      // Read the current state after waiting for the database: it may have changed meanwhile.
      const current = this.store.get(campaignId);
      if (current === undefined) return tableError("NOT_JOINED");
      this.commit(current, { ...parsed.data, campaignId, revision: current.revision + 1 }, false);
      return TABLE_OK;
    });
  }

  @SubscribeMessage(TABLE_EVENTS.deleteSnapshot)
  async deleteSnapshot(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    const checked = this.checkGm(client, body, snapshotMessageSchema);
    if (!checked.ok) return checked.ack;
    const { campaignId, snapshotId } = checked.message;
    return this.withStorage(async () =>
      (await this.snapshots.remove(campaignId, snapshotId))
        ? TABLE_OK
        : tableError("SNAPSHOT_NOT_FOUND"),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.saveHandout)
  saveHandout(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    let id: string | undefined;
    const ack = this.runGmAction(client, body, saveHandoutMessageSchema, (state, message) => {
      id = message.handout.id ?? randomUUID();
      // An id that does not exist yet is refused: the server names new entries (SEC-03).
      if (message.handout.id !== undefined && !state.handouts.some((item) => item.id === id)) {
        return { ok: false, code: "HANDOUT_NOT_FOUND" };
      }
      return saveHandout(state, { ...message.handout, id });
    });
    return ack.ok && id !== undefined ? { ok: true, handoutId: id } : ack;
  }

  @SubscribeMessage(TABLE_EVENTS.removeHandout)
  removeHandout(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, removeHandoutMessageSchema, (state, message) =>
      removeHandout(state, message.handoutId),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.placeTemplate)
  placeTemplate(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    const id = randomUUID();
    const ack = this.runGmAction(client, body, placeTemplateMessageSchema, (state, message) =>
      placeTemplate(state, { id, ...message.template }),
    );
    return ack.ok ? { ok: true, templateId: id } : ack;
  }

  @SubscribeMessage(TABLE_EVENTS.removeTemplate)
  removeTemplate(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, removeTemplateMessageSchema, (state, message) =>
      removeTemplate(state, message.templateId),
    );
  }

  /**
   * Chat, for the GM and the players. A whisper to the GM never reaches the players' room; only
   * the GM speaks as a token.
   */
  @SubscribeMessage(TABLE_EVENTS.chat)
  chat(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runAction(client, body, chatMessageSchema, "member", (state, message, userId) => {
      let speaker: string | null = null;
      if (message.speakerTokenId !== null) {
        const isGm =
          client.data.table?.audience === "gm" &&
          this.membership.roleOf(userId, message.campaignId) === "gm";
        if (!isGm) return { ok: false, code: "FORBIDDEN" };
        const token = state.tokens.find((item) => item.id === message.speakerTokenId);
        if (token === undefined) return { ok: false, code: "TOKEN_NOT_FOUND" };
        speaker = token.name;
      }
      return appendChat(state, {
        id: randomUUID(),
        author: { id: userId, name: this.membership.nameOf(userId, message.campaignId) ?? userId },
        speaker,
        text: message.text,
        to: message.to,
        sentAt: new Date().toISOString(),
      });
    });
  }

  @SubscribeMessage(TABLE_EVENTS.setCondition)
  setCondition(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, setConditionMessageSchema, (state, message) =>
      setCondition(state, message.tokenId, message.condition, message.isActive, message.rounds),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.removeToken)
  removeToken(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, removeTokenMessageSchema, (state, message) =>
      removeToken(state, message.tokenId),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.combat)
  combat(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.runGmAction(client, body, combatMessageSchema, (state, message) =>
      applyCombatAction(state, message.action),
    );
  }

  /**
   * Initiative roll, `1d20 + modifier`, made here by the dice engine (SEC-02). It goes to the roll
   * history, secret when the token is hidden from players, and sets the combatant's initiative.
   */
  @SubscribeMessage(TABLE_EVENTS.rollInitiative)
  rollInitiative(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    let rolled: TableRoll | undefined;
    const ack = this.runAction(
      client,
      body,
      rollInitiativeMessageSchema,
      "gm",
      (state, message, userId) => {
        const token = state.tokens.find((candidate) => candidate.id === message.tokenId);
        if (token === undefined) return { ok: false, code: "TOKEN_NOT_FOUND" };
        if (!state.combat?.combatants.some((combatant) => combatant.tokenId === token.id)) {
          return { ok: false, code: state.combat === null ? "NO_COMBAT" : "NOT_A_COMBATANT" };
        }
        const modifier = message.modifier;
        const expression =
          modifier === 0 ? "1d20" : `1d20 ${modifier < 0 ? "-" : "+"} ${Math.abs(modifier)}`;
        const result = this.diceRoller.roll(expression);
        if (!result.ok)
          return { ok: false, code: "INVALID_DICE_NOTATION", message: result.message };
        rolled = {
          id: randomUUID(),
          label: `Initiative: ${token.name}`,
          visibility: token.isVisibleToPlayers ? "public" : "gm",
          author: {
            id: userId,
            name: this.membership.nameOf(userId, message.campaignId) ?? userId,
          },
          rolledAt: new Date().toISOString(),
          ...result.outcome,
        };
        const withRoll = appendRoll(state, rolled);
        if (!withRoll.ok) return withRoll;
        const initiative = Math.min(MAX_INITIATIVE, Math.max(MIN_INITIATIVE, rolled.total));
        const updated = setInitiative(withRoll.state, token.id, initiative);
        return updated.ok
          ? { ok: true, state: { ...updated.state, revision: state.revision + 1 } }
          : updated;
      },
    );
    return ack.ok && rolled !== undefined ? { ok: true, roll: rolled } : ack;
  }

  /**
   * GM roll, public or secret. The roll is made here, on the server, by the dice engine
   * (SEC-02); the client only sent an intent. The acknowledgement carries the roll, so that the
   * dice roller can show its dice.
   */
  @SubscribeMessage(TABLE_EVENTS.roll)
  roll(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.rollFor(client, body, rollMessageSchema, "gm", (message) => message.visibility);
  }

  /**
   * Roll by a player (or by the GM from the player view): always public, broadcast to the GM
   * and the players with its author's name.
   */
  @SubscribeMessage(TABLE_EVENTS.playerRoll)
  playerRoll(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): TableAck {
    return this.rollFor(client, body, playerRollMessageSchema, "member", () => "public");
  }

  private rollFor<Message extends { campaignId: CampaignId; label: string; expression: string }>(
    client: TableSocket,
    body: unknown,
    schema: MessageSchema<Message>,
    allowed: Allowed,
    visibilityOf: (message: Message) => TableRollVisibility,
  ): TableAck {
    let rolled: TableRoll | undefined;
    const ack = this.runAction(client, body, schema, allowed, (state, message, userId) => {
      const result = this.diceRoller.roll(message.expression);
      if (!result.ok) {
        return { ok: false, code: "INVALID_DICE_NOTATION", message: result.message };
      }
      rolled = {
        id: randomUUID(),
        label: message.label,
        visibility: visibilityOf(message),
        author: { id: userId, name: this.membership.nameOf(userId, message.campaignId) ?? userId },
        rolledAt: new Date().toISOString(),
        ...result.outcome,
      };
      return appendRoll(state, rolled);
    });
    return ack.ok && rolled !== undefined ? { ok: true, roll: rolled } : ack;
  }

  /**
   * The checks of a GM action that does not change the state by itself: valid message, joined
   * table, GM in the GM room (SEC-07).
   */
  private checkGm<Message extends { campaignId: CampaignId }>(
    client: TableSocket,
    body: unknown,
    schema: MessageSchema<Message>,
  ): { ok: true; message: Message; state: TableState } | { ok: false; ack: TableAck } {
    const parsed = schema.safeParse(body);
    if (!parsed.success) return { ok: false, ack: tableError("INVALID_MESSAGE") };
    const message = parsed.data;
    const { table, userId } = client.data;
    if (table === undefined || userId === undefined || table.campaignId !== message.campaignId) {
      return { ok: false, ack: tableError("NOT_JOINED") };
    }
    const role = this.membership.roleOf(userId, message.campaignId);
    if (role === null) return { ok: false, ack: tableError("NOT_A_MEMBER") };
    if (table.audience !== "gm" || role !== "gm")
      return { ok: false, ack: tableError("FORBIDDEN") };
    const state = this.store.get(message.campaignId);
    if (state === undefined) return { ok: false, ack: tableError("NOT_JOINED") };
    return { ok: true, message, state };
  }

  /** Runs a save point operation; a database failure becomes a clear refusal. */
  private async withStorage(operation: () => Promise<TableAck>): Promise<TableAck> {
    try {
      return await operation();
    } catch (error) {
      this.logger.warn(`Save points unavailable: ${String(error)}`);
      return tableError("STORAGE_UNAVAILABLE");
    }
  }

  private runGmAction<Message extends { campaignId: CampaignId }>(
    client: TableSocket,
    body: unknown,
    schema: MessageSchema<Message>,
    apply: (state: TableState, message: Message) => ActionResult,
  ): TableAck {
    return this.runAction(client, body, schema, "gm", apply);
  }

  /**
   * Common path for actions: validate the message (DATA-05), check that the connection has
   * joined this campaign's table and that the user is still a member, in the GM's room for a GM
   * action (SEC-07), apply the pure action, save, then broadcast.
   */
  private runAction<Message extends { campaignId: CampaignId }>(
    client: TableSocket,
    body: unknown,
    schema: MessageSchema<Message>,
    allowed: Allowed,
    apply: (state: TableState, message: Message, userId: string) => ActionResult,
  ): TableAck {
    const parsed = schema.safeParse(body);
    if (!parsed.success) return tableError("INVALID_MESSAGE");
    const message = parsed.data;
    const denied = this.deniedAction(client, message.campaignId, allowed);
    if (denied !== null) return denied;
    const userId = client.data.userId;
    const state = this.store.get(message.campaignId);
    if (state === undefined || userId === undefined) return tableError("NOT_JOINED");

    const result = apply(state, message, userId);
    if (!result.ok) return tableError(result.code, result.message);
    this.commit(state, result.state);
    return TABLE_OK;
  }

  /** Saves a change, after the automatic fog, and sends it to both rooms. */
  private commit(previous: TableState, changed: TableState, writesSheets = true): void {
    const next = revealSight(previous, changed);
    this.store.save(next);
    this.broadcast(previous, next);
    if (writesSheets) this.writeSheets(previous, next);
  }

  /**
   * Why this connection may not act on this campaign's table, or `null` if it may: it must have
   * joined it, still be a member, and be in the GM's room as the GM for a GM action (SEC-07).
   */
  private deniedAction(
    client: TableSocket,
    campaignId: CampaignId,
    allowed: Allowed,
  ): TableAck | null {
    const { table, userId } = client.data;
    if (table === undefined || userId === undefined || table.campaignId !== campaignId) {
      return tableError("NOT_JOINED");
    }
    const role = this.membership.roleOf(userId, campaignId);
    if (role === null) return tableError("NOT_A_MEMBER");
    if (allowed === "gm" && (table.audience !== "gm" || role !== "gm")) {
      return tableError("FORBIDDEN");
    }
    return null;
  }

  /**
   * Gives back to nobody the character tokens whose character left the game (`charactersInGame`),
   * then tells the table. Called whenever the members are read again.
   */
  private releaseOrphanTokens(campaignId: CampaignId): void {
    const inGame = this.membership.charactersInGame(campaignId);
    const state = this.store.get(campaignId);
    if (inGame === null || state === undefined) return;
    const next = releaseCharacterTokens(state, inGame);
    if (next === null) return;
    this.store.save(next);
    this.broadcast(state, next);
  }

  /**
   * The full state to the GM's room. In the players' room, a player who owns no token gets the
   * shared projection; one who owns a token gets their own (their tokens are theirs alone). A
   * player whose view did not change gets nothing: even the timing of a hidden action must not
   * leak (SEC-08). Sockets are read from this server's own rooms, at once, so that views leave in
   * the order of the actions.
   */
  private broadcast(previous: TableState, state: TableState): void {
    this.server.to(tableRoom(state.campaignId, "gm")).emit(TABLE_EVENTS.gmState, state);
    const owners = new Set(
      [...previous.tokens, ...state.tokens].flatMap((token) =>
        token.ownerId === null ? [] : [token.ownerId],
      ),
    );
    const views = new Map<string | undefined, PlayerTableView | null>();
    const viewFor = (viewer: string | undefined) => {
      const key = viewer !== undefined && owners.has(viewer) ? viewer : undefined;
      if (!views.has(key)) {
        const view = this.playerView(state, key);
        const before = this.playerView(previous, key);
        views.set(key, visibleContent(before) === visibleContent(view) ? null : view);
      }
      return views.get(key) ?? null;
    };
    const room = this.server.sockets.adapter.rooms.get(tableRoom(state.campaignId, "players"));
    for (const socketId of room ?? []) {
      const socket = this.server.sockets.sockets.get(socketId) as TableSocket | undefined;
      if (socket === undefined) continue;
      const view = viewFor(socket.data.userId);
      if (view !== null) socket.emit(TABLE_EVENTS.playerView, view);
    }
  }

  /** What `viewerId` sees of the table, with the game's setting for walking tokens. */
  private playerView(state: TableState, viewerId: string | undefined): PlayerTableView {
    return projectForPlayers(state, viewerId, this.membership.playersMoveTokens(state.campaignId));
  }

  /** Every player of the table gets their view again (a setting they see changed). */
  private resendPlayerViews(state: TableState): void {
    const room = this.server.sockets.adapter.rooms.get(tableRoom(state.campaignId, "players"));
    for (const socketId of room ?? []) {
      const socket = this.server.sockets.sockets.get(socketId) as TableSocket | undefined;
      if (socket !== undefined)
        socket.emit(TABLE_EVENTS.playerView, this.playerView(state, socket.data.userId));
    }
  }

  /** Whether a token may be given to `userId`: a player of the game, or nobody (`null`). */
  private isPlayerOrNobody(userId: string | null, campaignId: CampaignId): boolean {
    return userId === null || this.membership.roleOf(userId, campaignId) === "player";
  }

  /**
   * Damage and healing taken by character tokens go to their sheets, one write after another so
   * that they apply in order. A failed write is logged; the table goes on.
   */
  private writeSheets(previous: TableState, next: TableState): void {
    for (const { characterId, change } of hitPointChanges(previous, next)) {
      this.sheetWrites = this.sheetWrites
        .then(() => this.sheets.changeHitPoints(next.campaignId, characterId, change))
        .catch((error: unknown) =>
          this.logger.warn(
            `Could not write ${change.type} ${change.amount} on character ${characterId}: ${String(error)}`,
          ),
        );
    }
  }

  /**
   * After a change to the game's members, reads them again and takes out of the table's rooms
   * whoever may no longer be there (removed player, former GM in the GM's room), telling them why.
   */
  private async recheckAccess(campaignId: CampaignId): Promise<void> {
    try {
      await this.membership.load(campaignId);
      for (const audience of ["gm", "players"] as const) {
        const room = tableRoom(campaignId, audience);
        for (const socket of await this.server.in(room).fetchSockets()) {
          const data = socket.data as TableSocketData;
          const role =
            data.userId === undefined ? null : this.membership.roleOf(data.userId, campaignId);
          const lost =
            role === null
              ? "NOT_A_MEMBER"
              : audience === "gm" && role !== "gm"
                ? "FORBIDDEN"
                : null;
          if (lost === null) continue;
          socket.leave(room);
          delete data.table;
          const notice: TableAccessLost = { error: accessError(lost) };
          socket.emit(TABLE_EVENTS.accessLost, notice);
        }
      }
      // After the removals, those still at the table get their view again, every time: a lobby
      // change may have turned the "players move their own token" setting on or off, and two
      // quick changes must not leave anyone on a stale value. A lobby change is seen by all, so
      // this resend tells nothing about the table.
      this.releaseOrphanTokens(campaignId);
      const state = this.store.get(campaignId);
      if (state !== undefined) this.resendPlayerViews(state);
    } catch (error) {
      this.logger.warn(`Table ${campaignId}: could not check its members (${String(error)})`);
    }
  }

  private async leaveCurrentTable(client: TableSocket): Promise<void> {
    const current = client.data.table;
    if (current === undefined) return;
    await client.leave(tableRoom(current.campaignId, current.audience));
    delete client.data.table;
  }
}

/** Shortest time between two pings of one connection. */
const PING_INTERVAL_MS = 500;

/** What players see, without the revision that changes on every action. */
function visibleContent(view: PlayerTableView): string {
  return JSON.stringify({ ...view, revision: 0 });
}

/**
 * In a started combat, a combatant moves on its own turn only. A token out of the combat, or
 * before the GM starts it, moves as outside combat.
 */
function isTokensTurn(state: TableState, tokenId: string): boolean {
  const combat = state.combat;
  if (combat === null || combat.currentTokenId === null) return true;
  const inCombat = combat.combatants.some((combatant) => combatant.tokenId === tokenId);
  return !inCombat || combat.currentTokenId === tokenId;
}

/** The error part of a refusal, for the `accessLost` notice. */
function accessError(code: "NOT_A_MEMBER" | "FORBIDDEN"): TableAccessLost["error"] {
  const refusal = tableError(code);
  if (refusal.ok) throw new Error("A refusal cannot be a success");
  return refusal.error;
}
