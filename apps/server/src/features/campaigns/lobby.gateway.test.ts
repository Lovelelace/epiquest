import { LOBBY_EVENTS, LOBBY_NAMESPACE, type Campaign, type LobbyAck } from "@epiquest/schemas";
import { io, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startCampaignsTestApp, type CampaignsTestApp } from "./campaigns.test-app.js";

type User = { id: string; cookie: string };

let test: CampaignsTestApp;
let gm: User;
let lea: User;
let tom: User;
const sockets: Socket[] = [];

beforeAll(async () => {
  test = await startCampaignsTestApp();
}, 60_000);

afterAll(async () => {
  await test.close();
});

beforeEach(async () => {
  await test.client.exec("delete from campaigns; delete from users;");
  gm = await test.signUp("Morgane");
  lea = await test.signUp("Léa");
  tom = await test.signUp("Tom");
});

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.disconnect();
});

/** A lobby connection, identified by the session cookie like a browser on the same site. */
async function connect(user?: User): Promise<Socket> {
  const socket = io(`${test.url}${LOBBY_NAMESPACE}`, {
    transports: ["websocket"],
    extraHeaders: user ? { cookie: user.cookie } : {},
  });
  sockets.push(socket);
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });
  return socket;
}

const watch = (socket: Socket, campaignId: unknown) =>
  socket.emitWithAck(LOBBY_EVENTS.watch, { campaignId }) as Promise<LobbyAck>;

/** Resolves with the next `changed` notice, or `null` if none comes within `ms`. */
const nextChange = (socket: Socket, ms = 1000) =>
  new Promise<unknown>((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    socket.once(LOBBY_EVENTS.changed, (payload: unknown) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

async function createGame(): Promise<Campaign & { inviteCode: string }> {
  return (await test.http().post("/campaigns").set("Cookie", gm.cookie).send({ name: "La Mine" }))
    .body as Campaign & { inviteCode: string };
}

describe("LobbyGateway", () => {
  it("tells the GM's lobby when a player joins", async () => {
    const game = await createGame();
    const socket = await connect(gm);
    expect(await watch(socket, game.id)).toEqual({ ok: true });
    const change = nextChange(socket);
    await test.http().post(`/invitations/${game.inviteCode}/join`).set("Cookie", lea.cookie);
    expect(await change).toEqual({ campaignId: game.id });
  });

  it("refuses a connection without a session, and a non-member", async () => {
    const game = await createGame();
    expect(await watch(await connect(), game.id)).toEqual({ ok: false, code: "UNAUTHENTICATED" });
    expect(await watch(await connect(tom), game.id)).toEqual({
      ok: false,
      code: "CAMPAIGN_NOT_FOUND",
    });
    expect(await watch(await connect(gm), "nope")).toEqual({ ok: false, code: "INVALID_MESSAGE" });
  });

  it("gives a removed player one last notice, then nothing more", async () => {
    const game = await createGame();
    await test.http().post(`/invitations/${game.inviteCode}/join`).set("Cookie", lea.cookie);
    const socket = await connect(lea);
    expect(await watch(socket, game.id)).toEqual({ ok: true });

    const removal = nextChange(socket);
    await test.http().delete(`/campaigns/${game.id}/members/${lea.id}`).set("Cookie", gm.cookie);
    expect(await removal).toEqual({ campaignId: game.id });

    // Let the gateway drop her from the room, then change the game again.
    await new Promise((resolve) => setTimeout(resolve, 100));
    const later = nextChange(socket, 300);
    await test.http().patch(`/campaigns/${game.id}`).set("Cookie", gm.cookie).send({ name: "X" });
    expect(await later).toBeNull();
  });

  it("tells every open lobby when the GM deletes the game", async () => {
    const game = await createGame();
    const socket = await connect(gm);
    await watch(socket, game.id);
    const change = nextChange(socket);
    await test.http().delete(`/campaigns/${game.id}`).set("Cookie", gm.cookie);
    expect(await change).toEqual({ campaignId: game.id });
  });
});

describe("The mobile app, with its token", () => {
  it("creates, joins and watches a game without any cookie", async () => {
    const email = "nora@example.com";
    const password = "correct horse battery";
    const opened = await test
      .http()
      .post("/auth/app/register")
      .send({ email, password, displayName: "Nora" })
      .expect(201);
    const { token } = opened.body as { token: string };
    const authorization = `Bearer ${token}`;
    const game = await createGame();

    const joined = await test
      .http()
      .post(`/invitations/${game.inviteCode}/join`)
      .set("Authorization", authorization);
    expect(joined.status).toBe(200);
    const list = await test.http().get("/campaigns").set("Authorization", authorization);
    expect(list.body).toEqual([expect.objectContaining({ id: game.id, myRole: "player" })]);

    const socket = io(`${test.url}${LOBBY_NAMESPACE}`, {
      transports: ["websocket"],
      auth: { token },
    });
    sockets.push(socket);
    expect(await watch(socket, game.id)).toEqual({ ok: true });
    const change = nextChange(socket);
    await test.http().post(`/invitations/${game.inviteCode}/join`).set("Cookie", tom.cookie);
    expect(await change).toEqual({ campaignId: game.id });
  });

  it("is refused with a wrong token", async () => {
    await test.http().get("/campaigns").set("Authorization", "Bearer nope").expect(401);
  });
});
