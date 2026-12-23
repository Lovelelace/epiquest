import {
  LOBBY_EVENTS,
  LOBBY_NAMESPACE,
  lobbyAckSchema,
  lobbyChangedSchema,
} from "@epiquest/schemas";
import { useEffect } from "react";
import { io } from "socket.io-client";
import { API_URL, sessionToken } from "../../shared/api";

/**
 * Calls `onChange` whenever the game changes on the server, and after each reconnection (the
 * phone was locked, or lost the network), in case something was missed. The caller then reads
 * the game again over HTTP. `onChange` must be stable.
 */
export function useLobbyUpdates(campaignId: string, onChange: () => void): void {
  useEffect(() => {
    const socket = io(`${API_URL}${LOBBY_NAMESPACE}`, {
      transports: ["websocket"],
      // Asked again at each reconnection.
      auth: (send) => send({ token: sessionToken() }),
    });
    let hasWatched = false;
    const watch = async () => {
      const reply: unknown = await socket
        .timeout(5000)
        .emitWithAck(LOBBY_EVENTS.watch, { campaignId });
      const ack = lobbyAckSchema.safeParse(reply);
      if (!ack.success || !ack.data.ok) return;
      if (hasWatched) onChange();
      hasWatched = true;
    };
    // Without an answer, the lobby still works: it is read again when the screen comes back.
    socket.on("connect", () => void watch().catch(() => undefined));
    socket.on(LOBBY_EVENTS.changed, (payload: unknown) => {
      const change = lobbyChangedSchema.safeParse(payload);
      if (change.success && change.data.campaignId === campaignId) onChange();
    });
    return () => {
      socket.disconnect();
    };
  }, [campaignId, onChange]);
}
