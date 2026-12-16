"use client";

import {
  LOBBY_EVENTS,
  LOBBY_NAMESPACE,
  lobbyAckSchema,
  lobbyChangedSchema,
} from "@epiquest/schemas";
import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { API_URL } from "@/shared/lib/api";

/**
 * Calls `onChange` whenever the game changes on the server (a player joins or leaves, the GM
 * changes a setting…), and after each reconnection, in case something was missed. The session
 * cookie identifies the connection; the caller reads the game again over HTTP. `null`: nothing
 * to watch.
 */
export function useLobbyUpdates(campaignId: string | null, onChange: () => void): void {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (campaignId === null) return;
    const socket = io(`${API_URL}${LOBBY_NAMESPACE}`, {
      transports: ["websocket"],
      withCredentials: true,
    });
    let hasWatched = false;
    socket.on("connect", () => {
      void socket
        .timeout(5000)
        .emitWithAck(LOBBY_EVENTS.watch, { campaignId })
        .then((reply: unknown) => {
          const ack = lobbyAckSchema.safeParse(reply);
          if (!ack.success || !ack.data.ok) return;
          // After a reconnection, catch up on what happened while offline.
          if (hasWatched) latest.current();
          hasWatched = true;
        })
        .catch(() => undefined);
    });
    socket.on(LOBBY_EVENTS.changed, (payload: unknown) => {
      const change = lobbyChangedSchema.safeParse(payload);
      if (change.success && change.data.campaignId === campaignId) latest.current();
    });
    return () => {
      socket.disconnect();
    };
  }, [campaignId]);
}
