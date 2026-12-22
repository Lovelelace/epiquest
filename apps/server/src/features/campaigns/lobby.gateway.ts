import {
  LOBBY_EVENTS,
  LOBBY_NAMESPACE,
  watchLobbyMessageSchema,
  type LobbyAck,
  type LobbyChanged,
} from "@epiquest/schemas";
import { Logger, type OnModuleDestroy } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayInit,
} from "@nestjs/websockets";
import type { DefaultEventsMap, Namespace, Socket } from "socket.io";
import { AuthService } from "../auth/auth.service.js";
import { CampaignEvents } from "./campaign-events.js";
import { CampaignsService } from "./campaigns.service.js";

interface LobbySocketData {
  /** Account of the session sent with the handshake. */
  userId?: string;
  /** The game whose lobby this connection watches. */
  campaignId?: string;
}

type LobbySocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, LobbySocketData>;

const lobbyRoom = (campaignId: string) => `lobby:${campaignId}`;

/**
 * Lobby real time: a member watches their game's lobby and is told when anything changes, then
 * reads the game again over HTTP. The connection is identified by its session only, a cookie
 * or the mobile app's token (ADR 0005); nothing about the game travels on the socket.
 */
@WebSocketGateway({ namespace: LOBBY_NAMESPACE })
export class LobbyGateway
  implements OnGatewayInit<Namespace>, OnGatewayConnection<LobbySocket>, OnModuleDestroy
{
  @WebSocketServer() readonly server!: Namespace; // provided by Nest after initialization
  private readonly logger = new Logger(LobbyGateway.name);
  private stopListening: (() => void) | undefined;
  /** Each connection's identity lookup: `watch` may arrive before it has finished. */
  private readonly identified = new WeakMap<LobbySocket, Promise<void>>();

  constructor(
    private readonly auth: AuthService,
    private readonly campaigns: CampaignsService,
    private readonly events: CampaignEvents,
  ) {}

  afterInit(): void {
    this.stopListening = this.events.onChanged((campaignId) => {
      void this.announce(campaignId);
    });
  }

  onModuleDestroy(): void {
    this.stopListening?.();
  }

  handleConnection(client: LobbySocket): Promise<void> {
    const lookup = this.auth
      .optionalAccountForHandshake(client.handshake)
      .then((account) => {
        if (account) client.data.userId = account.id;
      })
      .catch((error: unknown) => {
        this.logger.warn(`Connection ${client.id}: session not read (${String(error)})`);
      });
    this.identified.set(client, lookup);
    return lookup;
  }

  @SubscribeMessage(LOBBY_EVENTS.watch)
  async watch(
    @ConnectedSocket() client: LobbySocket,
    @MessageBody() body: unknown,
  ): Promise<LobbyAck> {
    const message = watchLobbyMessageSchema.safeParse(body);
    if (!message.success) return { ok: false, code: "INVALID_MESSAGE" };
    await this.identified.get(client);
    const { userId } = client.data;
    if (userId === undefined) return { ok: false, code: "UNAUTHENTICATED" };
    const { campaignId } = message.data;
    if ((await this.campaigns.roleOf(userId, campaignId)) === null)
      return { ok: false, code: "CAMPAIGN_NOT_FOUND" };
    if (client.data.campaignId !== undefined) await client.leave(lobbyRoom(client.data.campaignId));
    await client.join(lobbyRoom(campaignId));
    client.data.campaignId = campaignId;
    return { ok: true };
  }

  /**
   * Tells the game's open lobbies, then drops from the room whoever is no longer a member: a
   * removed player gets this last notice, reads the game, and learns they are out.
   */
  private async announce(campaignId: string): Promise<void> {
    const room = lobbyRoom(campaignId);
    const changed: LobbyChanged = { campaignId };
    this.server.to(room).emit(LOBBY_EVENTS.changed, changed);
    try {
      const sockets = await this.server.in(room).fetchSockets();
      for (const socket of sockets) {
        const data = socket.data as LobbySocketData;
        const stillMember =
          data.userId !== undefined &&
          (await this.campaigns.roleOf(data.userId, campaignId)) !== null;
        if (!stillMember) {
          socket.leave(room);
          delete data.campaignId;
        }
      }
    } catch (error) {
      this.logger.warn(`Lobby ${campaignId}: could not check its members (${String(error)})`);
    }
  }
}
