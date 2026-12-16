import {
  joinTableMessageSchema,
  moveTokenMessageSchema,
  playerRollMessageSchema,
  rollMessageSchema,
  setFogMessageSchema,
  setHitPointsMessageSchema,
  setTokenVisibilityMessageSchema,
  setWallsMessageSchema,
  TABLE_EVENTS,
  tableHandshakeSchema,
  type CampaignId,
  type PlayerTableView,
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
import { AuthService } from "../auth/auth.service.js";
import { CampaignEvents } from "../campaigns/campaign-events.js";
import {
  CAMPAIGN_MEMBERSHIP,
  DEMO_CAMPAIGN_ID,
  isDemoUser,
  type CampaignMembership,
} from "./campaign-membership.js";
import { DICE_ROLLER, type DiceRoller } from "./dice-roller.js";
import { projectForPlayers } from "./project-for-players.js";
import {
  appendRoll,
  moveToken,
  setFog,
  setHitPoints,
  setTokenVisibility,
  setWalls,
  type ActionResult,
} from "./table-actions.js";
import { TABLE_OK, tableError } from "./table-errors.js";
import { tableRoom } from "./table-rooms.js";
import { TABLE_STATE_STORE, type TableStateStore } from "./table-state.store.js";
import { TaskQueues } from "./task-queues.js";

/** What the server remembers about a connection. None of this comes from the client unvalidated. */
export interface TableSocketData {
  /** Account of the session cookie sent with the handshake. */
  accountId?: string;
  /** Demo user named by the client (`auth.userId`): accepted for the demo campaign only. */
  demoUserId?: string;
  /** Who acts at the joined table: the account, or the demo user at the demo table. */
  userId?: string;
  table?: { campaignId: CampaignId; audience: TableAudience };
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
  /** One action at a time per table: each reads the state the previous one saved. */
  private readonly queues = new TaskQueues();
  /** Each connection's identity lookup: a message may arrive before it has finished. */
  private readonly identified = new WeakMap<TableSocket, Promise<void>>();
  private stopListening: (() => void) | undefined;

  constructor(
    @Inject(CAMPAIGN_MEMBERSHIP) private readonly membership: CampaignMembership,
    @Inject(TABLE_STATE_STORE) private readonly store: TableStateStore,
    @Inject(DICE_ROLLER) private readonly diceRoller: DiceRoller,
    private readonly auth: AuthService,
    private readonly campaignEvents: CampaignEvents,
  ) {}

  afterInit(): void {
    // Someone removed, blocked or no longer GM leaves the rooms they may no longer be in.
    this.stopListening = this.campaignEvents.onChanged((campaignId) => {
      void this.recheckAccess(campaignId);
    });
  }

  onModuleDestroy(): void {
    this.stopListening?.();
  }

  /**
   * Identity: the account of the session cookie (ADR 0005). The demo users named by the client
   * are kept apart, and only ever count at the demo table.
   */
  handleConnection(client: TableSocket): Promise<void> {
    const handshake = tableHandshakeSchema.safeParse(client.handshake.auth);
    if (handshake.success && isDemoUser(handshake.data.userId))
      client.data.demoUserId = handshake.data.userId;
    const lookup = this.auth
      .optionalAccountForCookies(client.handshake.headers.cookie)
      .then((account) => {
        if (account) client.data.accountId = account.id;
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
    const userId =
      message.data.campaignId === DEMO_CAMPAIGN_ID ? client.data.demoUserId : client.data.accountId;
    if (userId === undefined) return tableError("UNAUTHENTICATED");

    const { campaignId, audience } = message.data;
    const member = await this.membership.memberOf(userId, campaignId);
    if (member === null) return tableError("NOT_A_MEMBER");
    if (audience === "gm" && member.role !== "gm") return tableError("FORBIDDEN");
    const state = await this.store.get(campaignId);
    if (state === undefined) return tableError("NOT_A_MEMBER");

    await this.leaveCurrentTable(client);
    await client.join(tableRoom(campaignId, audience));
    client.data.table = { campaignId, audience };
    client.data.userId = userId;
    this.logger.debug(`Connection ${client.id}: room ${tableRoom(campaignId, audience)}`);

    if (audience === "gm") client.emit(TABLE_EVENTS.gmState, state);
    else client.emit(TABLE_EVENTS.playerView, projectForPlayers(state));
    return TABLE_OK;
  }

  @SubscribeMessage(TABLE_EVENTS.moveToken)
  moveToken(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    return this.runGmAction(client, body, moveTokenMessageSchema, (state, message) =>
      moveToken(state, message.tokenId, message.position),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setFog)
  setFog(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): Promise<TableAck> {
    return this.runGmAction(client, body, setFogMessageSchema, (state, message) =>
      setFog(state, message.cells, message.isRevealed),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setWalls)
  setWalls(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    return this.runGmAction(client, body, setWallsMessageSchema, (state, message) =>
      setWalls(state, message.walls, message.isPresent),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setTokenVisibility)
  setTokenVisibility(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    return this.runGmAction(client, body, setTokenVisibilityMessageSchema, (state, message) =>
      setTokenVisibility(state, message.tokenId, message.isVisibleToPlayers),
    );
  }

  @SubscribeMessage(TABLE_EVENTS.setHitPoints)
  setHitPoints(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    return this.runGmAction(client, body, setHitPointsMessageSchema, (state, message) =>
      setHitPoints(state, message.tokenId, message.current),
    );
  }

  /**
   * GM roll, public or secret. The roll is made here, on the server, by the dice engine
   * (SEC-02); the client only sent an intent. The acknowledgement carries the roll, so that the
   * dice roller can show its dice.
   */
  @SubscribeMessage(TABLE_EVENTS.roll)
  roll(@ConnectedSocket() client: TableSocket, @MessageBody() body: unknown): Promise<TableAck> {
    return this.rollFor(client, body, rollMessageSchema, "gm", (message) => message.visibility);
  }

  /**
   * Roll by a player (or by the GM from the player view): always public, broadcast to the GM
   * and the players with its author's name.
   */
  @SubscribeMessage(TABLE_EVENTS.playerRoll)
  playerRoll(
    @ConnectedSocket() client: TableSocket,
    @MessageBody() body: unknown,
  ): Promise<TableAck> {
    return this.rollFor(client, body, playerRollMessageSchema, "member", () => "public");
  }

  private async rollFor<
    Message extends { campaignId: CampaignId; label: string; expression: string },
  >(
    client: TableSocket,
    body: unknown,
    schema: MessageSchema<Message>,
    allowed: Allowed,
    visibilityOf: (message: Message) => TableRollVisibility,
  ): Promise<TableAck> {
    let rolled: TableRoll | undefined;
    const ack = await this.runAction(client, body, schema, allowed, (state, message, member) => {
      const result = this.diceRoller.roll(message.expression);
      if (!result.ok) {
        return { ok: false, code: "INVALID_DICE_NOTATION", message: result.message };
      }
      rolled = {
        id: randomUUID(),
        label: message.label,
        visibility: visibilityOf(message),
        author: { id: member.userId, name: member.name },
        rolledAt: new Date().toISOString(),
        ...result.outcome,
      };
      return appendRoll(state, rolled);
    });
    return ack.ok && rolled !== undefined ? { ok: true, roll: rolled } : ack;
  }

  private runGmAction<Message extends { campaignId: CampaignId }>(
    client: TableSocket,
    body: unknown,
    schema: MessageSchema<Message>,
    apply: (state: TableState, message: Message) => ActionResult,
  ): Promise<TableAck> {
    return this.runAction(client, body, schema, "gm", apply);
  }

  /**
   * Common path for actions: validate the message (DATA-05), check that the connection has
   * joined this campaign's table and that the user is still a member, in the GM's room for a GM
   * action (SEC-07), apply the pure action, save, then broadcast.
   */
  private async runAction<Message extends { campaignId: CampaignId }>(
    client: TableSocket,
    body: unknown,
    schema: MessageSchema<Message>,
    allowed: Allowed,
    apply: (
      state: TableState,
      message: Message,
      member: { userId: string; name: string },
    ) => ActionResult,
  ): Promise<TableAck> {
    const parsed = schema.safeParse(body);
    if (!parsed.success) return tableError("INVALID_MESSAGE");
    const message = parsed.data;
    const { table, userId } = client.data;
    if (table === undefined || userId === undefined || table.campaignId !== message.campaignId) {
      return tableError("NOT_JOINED");
    }
    const member = await this.membership.memberOf(userId, message.campaignId);
    if (member === null) return tableError("NOT_A_MEMBER");
    if (allowed === "gm" && (table.audience !== "gm" || member.role !== "gm")) {
      return tableError("FORBIDDEN");
    }
    return this.queues.run(message.campaignId, async () => {
      const state = await this.store.get(message.campaignId);
      if (state === undefined) return tableError("NOT_JOINED");
      const result = apply(state, message, { userId, name: member.name });
      if (!result.ok) return tableError(result.code, result.message);
      await this.store.save(result.state);
      this.broadcast(state, result.state);
      return TABLE_OK;
    });
  }

  /**
   * A single projection per change, shared by the whole players' room. If the action changes
   * nothing of what players see (hidden token moved, secret roll), nothing is sent to them: even
   * the timing of a hidden action must not leak (SEC-08).
   */
  private broadcast(previous: TableState, state: TableState): void {
    this.server.to(tableRoom(state.campaignId, "gm")).emit(TABLE_EVENTS.gmState, state);
    const view = projectForPlayers(state);
    if (visibleContent(projectForPlayers(previous)) === visibleContent(view)) return;
    this.server.to(tableRoom(state.campaignId, "players")).emit(TABLE_EVENTS.playerView, view);
  }

  /**
   * After a change to the game's members, takes out of the table's rooms whoever may no longer
   * be there (removed player, former GM in the GM's room) and tells them why.
   */
  private async recheckAccess(campaignId: CampaignId): Promise<void> {
    try {
      for (const audience of ["gm", "players"] as const) {
        const room = tableRoom(campaignId, audience);
        for (const socket of await this.server.in(room).fetchSockets()) {
          const data = socket.data as TableSocketData;
          const member =
            data.userId === undefined
              ? null
              : await this.membership.memberOf(data.userId, campaignId);
          const lost =
            member === null
              ? "NOT_A_MEMBER"
              : audience === "gm" && member.role !== "gm"
                ? "FORBIDDEN"
                : null;
          if (lost === null) continue;
          socket.leave(room);
          delete data.table;
          const notice: TableAccessLost = { error: accessError(lost) };
          socket.emit(TABLE_EVENTS.accessLost, notice);
        }
      }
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

/** What players see, without the revision that changes on every action. */
function visibleContent(view: PlayerTableView): string {
  return JSON.stringify({ ...view, revision: 0 });
}

/** The error part of a refusal, for the `accessLost` notice. */
function accessError(code: "NOT_A_MEMBER" | "FORBIDDEN"): TableAccessLost["error"] {
  const refusal = tableError(code);
  if (refusal.ok) throw new Error("A refusal cannot be a success");
  return refusal.error;
}
