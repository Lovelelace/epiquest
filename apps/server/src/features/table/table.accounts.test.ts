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
import { DEMO_USERS } from "./campaign-membership.js";
import { NEW_TABLE_COLUMNS, NEW_TABLE_ROWS } from "./new-table.js";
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
  it("opens the new game's empty table to its GM, identified by the session", async () => {
    const { ack, first } = await join(gm, "gm");
    expect(ack).toEqual({ ok: true });
    const state = (await first) as TableState;
    expect(state).toMatchObject({ campaignId: game.id, revision: 0, tokens: [] });
    expect(state.map).toMatchObject({ columns: NEW_TABLE_COLUMNS, rows: NEW_TABLE_ROWS });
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

  it("lets the mobile app in with its token, as the same player", async () => {
    const { body } = await test
      .http()
      .post("/auth/app/register")
      .send({ email: "nora@example.com", password: "correct horse battery", displayName: "Nora" })
      .expect(201);
    const { token } = body as { token: string };
    await test
      .http()
      .post(`/invitations/${game.inviteCode}/join`)
      .set("Authorization", `Bearer ${token}`);
    const socket = await connect(undefined, { token });
    const first = nextMessage<PlayerTableView>(socket, TABLE_EVENTS.playerView);
    const players = { campaignId: game.id, audience: "players" };
    expect(await emitWithAck(socket, TABLE_EVENTS.join, players)).toEqual({ ok: true });
    expect(await first).toMatchObject({ campaignId: game.id });
    expect(
      await emitWithAck(socket, TABLE_EVENTS.join, { ...players, audience: "gm" }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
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

  it("signs a player's roll with their display name", async () => {
    const { socket } = await join(lea, "players");
    const ack = await emitWithAck(socket, TABLE_EVENTS.playerRoll, {
      campaignId: game.id,
      label: "Attack",
      expression: "1d20+5",
    });
    expect(ack).toMatchObject({ ok: true, roll: { author: { id: lea.id, name: "Léa" } } });
  });

  it("sees a player who joins after the GM opened the table", async () => {
    await join(gm, "gm");
    await test.http().post(`/invitations/${game.inviteCode}/join`).set("Cookie", tom.cookie);
    expect((await join(tom, "players")).ack).toEqual({ ok: true });
  });

  it("lets a player walk the token the GM gave them only if the game allows it", async () => {
    const { socket: gmSocket } = await join(gm, "gm");
    const placed = await emitWithAck(gmSocket, TABLE_EVENTS.addTokens, {
      campaignId: game.id,
      tokens: [
        {
          name: "Léa's ranger",
          kind: "character",
          position: { column: 1, row: 1 },
          isVisibleToPlayers: true,
          hitPoints: { current: 10, maximum: 10 },
          ownerId: lea.id,
        },
      ],
    });
    const [tokenId] = (placed as { tokenIds: string[] }).tokenIds;
    // A new table is all fog: a player only walks on revealed cells.
    await emitWithAck(gmSocket, TABLE_EVENTS.setFog, {
      campaignId: game.id,
      cells: [
        { column: 1, row: 1 },
        { column: 2, row: 1 },
      ],
      isRevealed: true,
    });
    // Tom is not in the game: the token cannot be his.
    expect(
      await emitWithAck(gmSocket, TABLE_EVENTS.setTokenOwner, {
        campaignId: game.id,
        tokenId,
        ownerId: tom.id,
      }),
    ).toMatchObject({ ok: false, error: { code: "OWNER_NOT_A_PLAYER" } });

    const { socket } = await join(lea, "players");
    const walk = () =>
      emitWithAck(socket, TABLE_EVENTS.moveOwnToken, {
        campaignId: game.id,
        tokenId,
        position: { column: 2, row: 1 },
      });
    expect(await walk()).toMatchObject({ ok: false, error: { code: "PLAYERS_CANNOT_MOVE" } });
    const allowed = nextMessage<PlayerTableView>(socket, TABLE_EVENTS.playerView);
    await test
      .http()
      .patch(`/campaigns/${game.id}`)
      .set("Cookie", gm.cookie)
      .send({ playersMoveTokens: true })
      .expect(200);
    // The players at the table learn it at once.
    expect((await allowed).playersMoveTokens).toBe(true);
    expect(await walk()).toEqual({ ok: true });
  });

  it("leaves players on the last value when the GM switches the setting on and off quickly", async () => {
    const { socket } = await join(lea, "players");
    const views: PlayerTableView[] = [];
    socket.on(TABLE_EVENTS.playerView, (view: PlayerTableView) => views.push(view));
    const setTo = (playersMoveTokens: boolean) =>
      test
        .http()
        .patch(`/campaigns/${game.id}`)
        .set("Cookie", gm.cookie)
        .send({ playersMoveTokens })
        .expect(200);
    await Promise.all([setTo(true), setTo(false)]);
    await setTo(true);
    await setTo(false);
    await expect.poll(() => views.at(-1)?.playersMoveTokens).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(views.at(-1)?.playersMoveTokens).toBe(false);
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
});
