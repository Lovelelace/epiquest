import {
  describeChanges,
  type PlayerTableView,
  playerTableViewSchema,
  TABLE_EVENTS,
  tableAccessLostSchema,
  tableAckSchema,
} from "@epiquest/schemas";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { io } from "socket.io-client";
import { API_URL, sessionToken } from "../../shared/api";

export type TableStatus = "connecting" | "live" | "reconnecting" | "refused";

export interface PlayerTable {
  status: TableStatus;
  /** Why the server refuses, or `null`. */
  refusal: string | null;
  /** The last view received: kept on screen while reconnecting. */
  view: PlayerTableView | null;
  retry: () => void;
}

const ACK_TIMEOUT_MS = 5000;

/**
 * The game table as the signed-in player sees it, live. The server filters what it sends: this
 * only joins the players' room, keeps the latest view, joins again after a cut (the phone was
 * locked, or lost the network) and has TalkBack read what changes (A11Y-10).
 */
export function usePlayerTable(campaignId: string): PlayerTable {
  const [status, setStatus] = useState<TableStatus>("connecting");
  const [refusal, setRefusal] = useState<string | null>(null);
  const [view, setView] = useState<PlayerTableView | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const socket = io(API_URL, {
      transports: ["websocket"],
      // Asked again at each reconnection.
      auth: (send) => send({ token: sessionToken() }),
    });
    let last: PlayerTableView | null = null;

    const refuse = (message: string) => {
      setStatus("refused");
      setRefusal(message);
      setView(null);
      socket.disconnect();
    };

    const join = async () => {
      const reply: unknown = await socket
        .timeout(ACK_TIMEOUT_MS)
        .emitWithAck(TABLE_EVENTS.join, { campaignId, audience: "players" });
      const ack = tableAckSchema.parse(reply);
      if (ack.ok) setStatus("live");
      else refuse(ack.error.message);
    };

    socket.on("connect", () => {
      // No answer to the join: start again with a new connection.
      join().catch(() => {
        if (socket.connected) socket.disconnect().connect();
      });
    });
    socket.on("connect_error", () => setStatus("reconnecting"));
    socket.on("disconnect", () =>
      setStatus((current) => (current === "refused" ? current : "reconnecting")),
    );
    socket.on(TABLE_EVENTS.playerView, (payload: unknown) => {
      const parsed = playerTableViewSchema.safeParse(payload);
      // An unexpected message keeps the last valid view.
      if (!parsed.success || parsed.data.campaignId !== campaignId) return;
      const next = parsed.data;
      if (last !== null && last.revision > next.revision) return;
      const changes = describeChanges(last, next);
      last = next;
      setView(next);
      if (changes.length > 0) AccessibilityInfo.announceForAccessibility(changes.join(" "));
    });
    // Removed from the game: the server stops sending, and says why.
    socket.on(TABLE_EVENTS.accessLost, (payload: unknown) => {
      const notice = tableAccessLostSchema.safeParse(payload);
      refuse(notice.success ? notice.data.error.message : "You no longer have access.");
    });

    return () => {
      socket.disconnect();
    };
  }, [campaignId, attempt]);

  const retry = useCallback(() => {
    setStatus("connecting");
    setRefusal(null);
    setAttempt((count) => count + 1);
  }, []);

  return { status, refusal, view, retry };
}
