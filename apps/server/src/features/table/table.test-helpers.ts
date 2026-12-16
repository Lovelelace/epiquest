import {
  TABLE_EVENTS,
  type PlayerTableView,
  type TableAck,
  type TableState,
} from "@epiquest/schemas";
import type { INestApplication } from "@nestjs/common";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { Test } from "@nestjs/testing";
import type { AddressInfo } from "node:net";
import { io, type Socket } from "socket.io-client";
import { APP_CONFIG } from "../../shared/config/config.module.js";
import type { AppConfig } from "../../shared/config/config.js";
import { DATABASE } from "../../shared/database/database.module.js";
import { TableModule } from "./table.module.js";

const config: AppConfig = {
  port: 3000,
  webOrigin: "http://localhost:3001",
  databaseUrl: "",
  secureCookies: true,
};

/** Delay after which an expected message is considered never received. */
const RECEIVE_TIMEOUT_MS = 2000;

export interface TableTestApp {
  app: INestApplication;
  url: string;
  connect(userId?: string): Promise<Socket>;
  close(): Promise<void>;
}

/**
 * Starts a real Socket.IO server with the table module, on a free port, for the demo campaign:
 * its members and table live in memory, so the database is never reached (`table.accounts.test.ts`
 * covers real games).
 */
export async function startTableTestApp(): Promise<TableTestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [TableModule] })
    .useMocker((token) => {
      if (token === APP_CONFIG) return config;
      if (token === DATABASE) return { db: {} };
      return undefined;
    })
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useWebSocketAdapter(new IoAdapter(app));
  await app.listen(0);
  const { port } = app.getHttpServer().address() as AddressInfo; // Node HTTP server listening over TCP
  const url = `http://localhost:${port}`;
  const sockets: Socket[] = [];

  return {
    app,
    url,
    async connect(userId?: string): Promise<Socket> {
      const auth = userId === undefined ? {} : { userId };
      const socket = io(url, { transports: ["websocket"], auth, forceNew: true });
      sockets.push(socket);
      await new Promise<void>((resolve, reject) => {
        socket.once("connect", resolve);
        socket.once("connect_error", reject);
      });
      return socket;
    },
    async close(): Promise<void> {
      for (const socket of sockets) socket.disconnect();
      await app.close();
    },
  };
}

/** Emits a message and waits for the server's acknowledgement. */
export function emitWithAck(socket: Socket, event: string, payload: unknown): Promise<TableAck> {
  return socket.timeout(RECEIVE_TIMEOUT_MS).emitWithAck(event, payload) as Promise<TableAck>; // shape guaranteed by the gateway
}

/** Waits for the next message of an event, or fails after the delay. */
export function nextMessage<T>(socket: Socket, event: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onMessage);
      reject(new Error(`No "${event}" message received`));
    }, RECEIVE_TIMEOUT_MS);
    function onMessage(payload: T): void {
      clearTimeout(timer);
      resolve(payload);
    }
    socket.once(event, onMessage);
  });
}

/** Records every message a connection receives, to check what never arrived. */
export function recordMessages(socket: Socket): Array<{ event: string; payload: unknown }> {
  const received: Array<{ event: string; payload: unknown }> = [];
  socket.onAny((event: string, payload: unknown) => received.push({ event, payload }));
  return received;
}

export const nextGmState = (socket: Socket): Promise<TableState> =>
  nextMessage<TableState>(socket, TABLE_EVENTS.gmState);

export const nextPlayerView = (socket: Socket): Promise<PlayerTableView> =>
  nextMessage<PlayerTableView>(socket, TABLE_EVENTS.playerView);

/** Waits for the player view at a given revision, ignoring earlier ones. */
export function playerViewAtRevision(socket: Socket, revision: number): Promise<PlayerTableView> {
  return new Promise<PlayerTableView>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(TABLE_EVENTS.playerView, onView);
      reject(new Error(`No player view at revision ${revision} received`));
    }, RECEIVE_TIMEOUT_MS);
    function onView(view: PlayerTableView): void {
      if (view.revision !== revision) return;
      clearTimeout(timer);
      socket.off(TABLE_EVENTS.playerView, onView);
      resolve(view);
    }
    socket.on(TABLE_EVENTS.playerView, onView);
  });
}
