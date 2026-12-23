import {
  describeChanges,
  type PlayerTableView,
  type TableAck,
  playerTableViewSchema,
  TABLE_EVENTS,
  tableAccessLostSchema,
  tableAckSchema,
} from "@epiquest/schemas";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { io, type Socket } from "socket.io-client";
import { API_URL, ApiError, NetworkError, sessionToken } from "../../shared/api";

export type TableStatus = "connecting" | "live" | "reconnecting" | "refused";

/** What the server answers to an action it accepts. */
type Accepted = Extract<TableAck, { ok: true }>;

/**
 * Asks the server for an action on this table. Throws an `ApiError` when it refuses, and a
 * `NetworkError` when it does not answer.
 */
export type SendToTable = (event: string, action: object) => Promise<Accepted>;

export interface PlayerTable {
  status: TableStatus;
  /** Why the server refuses, or `null`. */
  refusal: string | null;
  /** The last view received: kept on screen while reconnecting. */
  view: PlayerTableView | null;
  send: SendToTable;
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
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = io(API_URL, {
      transports: ["websocket"],
      // Asked again at each reconnection.
      auth: (send) => send({ token: sessionToken() }),
    });
    socketRef.current = socket;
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
      socketRef.current = null;
      socket.disconnect();
    };
  }, [campaignId, attempt]);

  const send = useCallback<SendToTable>(
    async (event, action) => {
      const socket = socketRef.current;
      if (!socket?.connected) throw new NetworkError();
      const reply: unknown = await socket
        .timeout(ACK_TIMEOUT_MS)
        .emitWithAck(event, { campaignId, ...action })
        .catch(() => {
          throw new NetworkError();
        });
      const ack = tableAckSchema.parse(reply);
      if (!ack.ok) throw new ApiError(400, ack.error.code, ack.error.message);
      return ack;
    },
    [campaignId],
  );

  const retry = useCallback(() => {
    setStatus("connecting");
    setRefusal(null);
    setAttempt((count) => count + 1);
  }, []);

  return { status, refusal, view, send, retry };
}
