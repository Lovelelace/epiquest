import {
  TABLE_EVENTS,
  type Campaign,
  type PlayerTableView,
  type TableAccessLost,
  type TableState,
} from "@epiquest/schemas";
import { io, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startCampaignsTestApp, type CampaignsTestApp } from "../campaigns/campaigns.test-app.js";
import { BLANK_MAP_COLUMNS, BLANK_MAP_ROWS } from "./blank-table.js";
import { DEMO_USERS } from "./campaign-membership.js";
import { emitWithAck, nextMessage } from "./table.test-helpers.js";

type User = { id: string; cookie: string };

let test: CampaignsTestApp;
let gm: User;
let lea: User;
let tom: User;
let game: Campaign & { inviteCode: string };
const sockets: Socket[] = [];

beforeAll(async () => {
  test = await startCampaignsTestApp(undefined, { withTable: true });
}, 60_000);

afterAll(async () => {
  await test.close();
});

beforeEach(async () => {
  await test.client.exec("delete from campaigns; delete from users;");
  gm = await test.signUp("Morgane");
  lea = await test.signUp("Léa");
  tom = await test.signUp("Tom");
  game = (await test.http().post("/campaigns").set("Cookie", gm.cookie).send({ name: "La Mine" }))
    .body as Campaign & { inviteCode: string };
  await test.http().post(`/invitations/${game.inviteCode}/join`).set("Cookie", lea.cookie);
});

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.disconnect();
});

/** A table connection identified by the session cookie, like a browser on the same site. */
async function connect(user?: User, auth: Record<string, string> = {}): Promise<Socket> {
  const socket = io(test.url, {
    transports: ["websocket"],
    forceNew: true,
    auth,
    extraHeaders: user ? { cookie: user.cookie } : {},
  });
  sockets.push(socket);
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });
  return socket;
}

async function join(user: User, audience: "gm" | "players") {
  const socket = await connect(user);
  const first = nextMessage<TableState | PlayerTableView>(
    socket,
    audience === "gm" ? TABLE_EVENTS.gmState : TABLE_EVENTS.playerView,
  );
  const ack = await emitWithAck(socket, TABLE_EVENTS.join, { campaignId: game.id, audience });
  return { socket, ack, first };
}

describe("Table of a real game", () => {
  it("opens a blank map to its GM, identified by the session", async () => {
    const { ack, first } = await join(gm, "gm");
    expect(ack).toEqual({ ok: true });
    const state = (await first) as TableState;
    expect(state).toMatchObject({ campaignId: game.id, revision: 0, tokens: [], rolls: [] });
    expect(state.map).toMatchObject({
      columns: BLANK_MAP_COLUMNS,
      rows: BLANK_MAP_ROWS,
      walls: [],
    });
    expect(state.revealedCells).toHaveLength(BLANK_MAP_COLUMNS * BLANK_MAP_ROWS);
  });

  it("waits for the session to be read before handling a join sent at once", async () => {
    const socket = io(test.url, {
      transports: ["websocket"],
      forceNew: true,
      extraHeaders: { cookie: gm.cookie },
    });
    sockets.push(socket);
    // Sent before the connection is even open: it arrives together with the handshake.
    const ack = await socket
      .timeout(2000)
      .emitWithAck(TABLE_EVENTS.join, { campaignId: game.id, audience: "gm" });
    expect(ack).toEqual({ ok: true });
  });

  it("lets a player in the players' view only", async () => {
    expect((await join(lea, "players")).ack).toEqual({ ok: true });
    expect((await join(lea, "gm")).ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("refuses a non-member, a visitor without a session and a demo name", async () => {
    const tomSocket = await connect(tom);
    expect(
      await emitWithAck(tomSocket, TABLE_EVENTS.join, { campaignId: game.id, audience: "players" }),
    ).toMatchObject({ ok: false, error: { code: "NOT_A_MEMBER" } });
    for (const socket of [
      await connect(),
      await connect(undefined, { userId: DEMO_USERS.gameMaster }),
    ])
      expect(
        await emitWithAck(socket, TABLE_EVENTS.join, { campaignId: game.id, audience: "gm" }),
      ).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
  });

  it("signs rolls with the member's display name and saves the table in the database", async () => {
    const { socket } = await join(lea, "players");
    const ack = await emitWithAck(socket, TABLE_EVENTS.playerRoll, {
      campaignId: game.id,
      label: "Attack",
      expression: "1d20+5",
    });
    expect(ack).toMatchObject({ ok: true, roll: { author: { id: lea.id, name: "Léa" } } });
    const saved = await test.client.query<{ revision: number; state: TableState }>(
      "select revision, state from campaign_tables where campaign_id = $1",
      [game.id],
    );
    expect(saved.rows[0]?.revision).toBe(1);
    expect(saved.rows[0]?.state.rolls[0]?.label).toBe("Attack");

    // A new connection starts from the saved table.
    const again = await join(gm, "gm");
    expect(((await again.first) as TableState).revision).toBe(1);
  });

  it("keeps every action when several arrive together", async () => {
    const { socket } = await join(gm, "gm");
    await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        emitWithAck(socket, TABLE_EVENTS.roll, {
          campaignId: game.id,
          label: `Roll ${index}`,
          expression: "1d6",
          visibility: "public",
        }),
      ),
    );
    const saved = await test.client.query<{ state: TableState }>(
      "select state from campaign_tables where campaign_id = $1",
      [game.id],
    );
    expect(saved.rows[0]?.state.revision).toBe(5);
    expect(saved.rows[0]?.state.rolls).toHaveLength(5);
  });

  it("puts out of the table a player the GM removes", async () => {
    const { socket } = await join(lea, "players");
    const lost = nextMessage<TableAccessLost>(socket, TABLE_EVENTS.accessLost);
    await test.http().delete(`/campaigns/${game.id}/members/${lea.id}`).set("Cookie", gm.cookie);
    expect((await lost).error.code).toBe("NOT_A_MEMBER");
    const ack = await emitWithAck(socket, TABLE_EVENTS.playerRoll, {
      campaignId: game.id,
      label: "Sneaky",
      expression: "1d20",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "NOT_JOINED" } });
  });

  it("takes the former GM out of the GM's view when they hand the role over", async () => {
    const { socket } = await join(gm, "gm");
    const lost = nextMessage<TableAccessLost>(socket, TABLE_EVENTS.accessLost);
    await test
      .http()
      .post(`/campaigns/${game.id}/transfer-gm`)
      .set("Cookie", gm.cookie)
      .send({ userId: lea.id });
    expect((await lost).error.code).toBe("FORBIDDEN");
    expect((await join(lea, "gm")).ack).toEqual({ ok: true });
  });

  it("lets a player move the token the GM gave them only if the game allows it", async () => {
    const { socket: gmSocket } = await join(gm, "gm");
    const created = nextMessage<TableState>(gmSocket, TABLE_EVENTS.gmState);
    expect(
      await emitWithAck(gmSocket, TABLE_EVENTS.createToken, {
        campaignId: game.id,
        name: "Lyra",
        kind: "character",
        position: { column: 0, row: 0 },
        hitPointsMaximum: 12,
        speed: 30,
        isVisibleToPlayers: true,
        ownerId: lea.id,
      }),
    ).toEqual({ ok: true });
    const tokenId = (await created).tokens[0]!.id;
    const { socket } = await join(lea, "players");
    const move = () =>
      emitWithAck(socket, TABLE_EVENTS.moveOwnToken, {
        campaignId: game.id,
        tokenId,
        position: { column: 1, row: 1 },
      });
    expect(await move()).toMatchObject({ ok: false, error: { code: "PLAYERS_CANNOT_MOVE" } });
    await test
      .http()
      .patch(`/campaigns/${game.id}`)
      .set("Cookie", gm.cookie)
      .send({ playersMoveTokens: true });
    expect(await move()).toEqual({ ok: true });
  });

  it("gives tokens to the game's players only", async () => {
    const { socket } = await join(gm, "gm");
    const token = (ownerId: string) => ({
      campaignId: game.id,
      name: "Pet",
      kind: "creature",
      position: { column: 0, row: 0 },
      hitPointsMaximum: 3,
      speed: 30,
      isVisibleToPlayers: true,
      ownerId,
    });
    for (const ownerId of [tom.id, gm.id])
      expect(await emitWithAck(socket, TABLE_EVENTS.createToken, token(ownerId))).toMatchObject({
        ok: false,
        error: { code: "OWNER_NOT_A_PLAYER" },
      });
    expect(await emitWithAck(socket, TABLE_EVENTS.createToken, token(lea.id))).toEqual({
      ok: true,
    });
  });
});
