import { SubscribeMessage, WebSocketGateway } from "@nestjs/websockets";

/**
 * Base Socket.IO gateway: checks that real time works.
 * Features declare their own gateways in their folder.
 * CORS is configured by the adapter (see main.ts).
 */
@WebSocketGateway()
export class RealtimeGateway {
  @SubscribeMessage("ping")
  ping(): { event: string; data: string } {
    return { event: "pong", data: "pong" };
  }
}
