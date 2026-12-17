"use client";

import {
  playerTableViewSchema,
  TABLE_EVENTS,
  tableAccessLostSchema,
  tableAckSchema,
  tablePingSchema,
  tableStateSchema,
  type PlayerTableView,
  type TablePing,
  type TableAck,
  type TableAudience,
  type TableState,
} from "@epiquest/schemas";
import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { API_URL } from "@/shared/lib/api";

/** How long a ping stays on the map. */
export const PING_DURATION_MS = 3000;

/** How long to wait for an acknowledgement from the server. */
const ACK_TIMEOUT_MS = 5000;

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "refused";

interface AudienceSnapshot {
  gm: TableState;
  players: PlayerTableView;
}

const SNAPSHOT_SOURCES = {
  gm: { event: TABLE_EVENTS.gmState, schema: tableStateSchema },
  players: { event: TABLE_EVENTS.playerView, schema: playerTableViewSchema },
} as const;

export interface TableConnection<A extends TableAudience> {
  status: ConnectionStatus;
  /** Readable message when the server denies access. */
  refusal: string | null;
  snapshot: AudienceSnapshot[A] | null;
  /** Pings of the last few seconds, oldest first. */
  pings: readonly TablePing[];
  /** Sends an action to the server and waits for its acknowledgement. */
  send(event: string, payload: unknown): Promise<TableAck>;
}

const NOT_CONNECTED: TableAck = {
  ok: false,
  error: { code: "NOT_JOINED", message: "Connecting to the server, try again." },
};

/**
 * Real-time connection to a campaign's table, for a given audience.
 * The server decides what is sent: this hook only joins the room, keeps the latest state
 * received (highest revision) and rejoins after a reconnection.
 */
export function useTableConnection<A extends TableAudience>(options: {
  campaignId: string;
  /** The demo user at the demo table; at a real game, the session cookie says who connects. */
  demoUserId: string | undefined;
  audience: A;
}): TableConnection<A> {
  const { campaignId, demoUserId, audience } = options;
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [refusal, setRefusal] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<AudienceSnapshot[A] | null>(null);
  const [pings, setPings] = useState<TablePing[]>([]);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = io(API_URL, {
      auth: demoUserId === undefined ? {} : { userId: demoUserId },
      transports: ["websocket"],
      withCredentials: true,
    });
    socketRef.current = socket;
    const source = SNAPSHOT_SOURCES[audience];

    socket.on(source.event, (payload: unknown) => {
      const parsed = source.schema.safeParse(payload);
      if (!parsed.success) return; // unexpected message: keep the last valid state
      // The schema chosen by `audience` produces exactly AudienceSnapshot[A].
      const next = parsed.data as AudienceSnapshot[A];
      setSnapshot((current) =>
        current !== null && current.revision > next.revision ? current : next,
      );
    });

    const timers = new Set<ReturnType<typeof setTimeout>>();
    socket.on(TABLE_EVENTS.pinged, (payload: unknown) => {
      const parsed = tablePingSchema.safeParse(payload);
      if (!parsed.success) return;
      const ping = parsed.data;
      setPings((current) => [...current.slice(-9), ping]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setPings((current) => current.filter((item) => item.id !== ping.id));
      }, PING_DURATION_MS);
      timers.add(timer);
    });

    socket.on("connect", () => {
      setStatus("connecting");
      void socket
        .timeout(ACK_TIMEOUT_MS)
        .emitWithAck(TABLE_EVENTS.join, { campaignId, audience })
        .then((reply: unknown) => {
          const ack = tableAckSchema.parse(reply);
          if (ack.ok) {
            setStatus("connected");
            setRefusal(null);
          } else {
            setStatus("refused");
            setRefusal(ack.error.message);
          }
        })
        .catch(() => setStatus("reconnecting"));
    });
    // Removed from the game, or no longer its GM: the server stops sending, and says why.
    socket.on(TABLE_EVENTS.accessLost, (payload: unknown) => {
      const notice = tableAccessLostSchema.safeParse(payload);
      setStatus("refused");
      setRefusal(notice.success ? notice.data.error.message : "You no longer have access.");
      socket.disconnect();
    });
    socket.on("disconnect", () =>
      setStatus((current) => (current === "refused" ? current : "reconnecting")),
    );
    socket.io.on("reconnect_attempt", () => setStatus("reconnecting"));

    return () => {
      for (const timer of timers) clearTimeout(timer);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [campaignId, demoUserId, audience]);

  const send = useCallback(async (event: string, payload: unknown): Promise<TableAck> => {
    const socket = socketRef.current;
    if (socket === null || !socket.connected) return NOT_CONNECTED;
    try {
      const reply: unknown = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck(event, payload);
      return tableAckSchema.parse(reply);
    } catch {
      return NOT_CONNECTED;
    }
  }, []);

  return { status, refusal, snapshot, pings, send };
}
