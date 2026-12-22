import { playerTableViewSchema, TABLE_EVENTS } from "@epiquest/schemas";
import type { Socket } from "socket.io-client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_CAMPAIGN_ID, DEMO_USERS } from "./campaign-membership.js";
import { createDemoTableState } from "./demo-table.js";
import {
  emitWithAck,
  nextGmState,
  nextPlayerView,
  recordMessages,
  startTableTestApp,
  type TableTestApp,
} from "./table.test-helpers.js";

const demo = createDemoTableState();
const tokenNamed = (name: string) => demo.tokens.find((token) => token.name === name)!;
const LYRA = tokenNamed("Lyra");
const BRANN = tokenNamed("Brann");
const campaignId = DEMO_CAMPAIGN_ID;

describe("TableGateway: players move their own tokens", () => {
  let table: TableTestApp;
  let gm: Socket;
  let first: Socket;
  let second: Socket;

  beforeEach(async () => {
    table = await startTableTestApp();
    gm = await table.connect(DEMO_USERS.gameMaster);
    first = await table.connect(DEMO_USERS.firstPlayer);
    second = await table.connect(DEMO_USERS.secondPlayer);
    const joined = [nextGmState(gm), nextPlayerView(first), nextPlayerView(second)];
    await emitWithAck(gm, TABLE_EVENTS.join, { campaignId, audience: "gm" });
    await emitWithAck(first, TABLE_EVENTS.join, { campaignId, audience: "players" });
    await emitWithAck(second, TABLE_EVENTS.join, { campaignId, audience: "players" });
    await Promise.all(joined);
  });

  afterEach(async () => {
    await table.close();
  });

  const walk = (socket: Socket, tokenId: string, column: number, row: number) =>
    emitWithAck(socket, TABLE_EVENTS.moveOwnToken, {
      campaignId,
      tokenId,
      position: { column, row },
    });

  it("gives each player their own view: their tokens marked, with movement", async () => {
    const own = nextPlayerView(first);
    await emitWithAck(first, TABLE_EVENTS.join, { campaignId, audience: "players" });
    const view = playerTableViewSchema.parse(await own);
    expect(view.tokens.find((token) => token.id === LYRA.id)).toMatchObject({
      isMine: true,
      movement: { speed: 30, left: 30 },
    });
    expect(view.tokens.find((token) => token.id === BRANN.id)).toMatchObject({
      isMine: false,
      movement: null,
    });
  });

  it("lets a player walk their token, and everyone sees it", async () => {
    const gmUpdate = nextGmState(gm);
    const firstUpdate = nextPlayerView(first);
    const secondUpdate = nextPlayerView(second);
    expect(await walk(first, LYRA.id, 2, 2)).toEqual({ ok: true });
    expect((await gmUpdate).tokens.find((token) => token.id === LYRA.id)).toMatchObject({
      position: { column: 2, row: 2 },
      movementUsed: 5,
    });
    expect((await firstUpdate).tokens.find((token) => token.id === LYRA.id)?.movement).toEqual({
      speed: 30,
      left: 25,
    });
    expect((await secondUpdate).tokens.find((token) => token.id === LYRA.id)).toMatchObject({
      position: { column: 2, row: 2 },
      movement: null,
    });
  });

  it("refuses another player's token, and the GM's free move to a player", async () => {
    expect(await walk(first, BRANN.id, 2, 2)).toMatchObject({
      ok: false,
      error: { code: "NOT_YOUR_TOKEN" },
    });
    expect(
      await emitWithAck(first, TABLE_EVENTS.moveToken, {
        campaignId,
        tokenId: LYRA.id,
        position: { column: 2, row: 2 },
      }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("stops a token at its speed until a new round or a Dash", async () => {
    // The demo walls stand east of column 4 in rows 1 and 2: stay on row 1 west of it.
    expect(await walk(first, LYRA.id, 4, 1)).toEqual({ ok: true });
    expect(await walk(first, LYRA.id, 1, 1)).toEqual({ ok: true });
    expect(await walk(first, LYRA.id, 4, 1)).toMatchObject({
      ok: false,
      error: { code: "NOT_ENOUGH_MOVEMENT" },
    });
    expect(await emitWithAck(gm, TABLE_EVENTS.dash, { campaignId, tokenId: LYRA.id })).toEqual({
      ok: true,
    });
    expect(await walk(first, LYRA.id, 4, 1)).toEqual({ ok: true });
    expect(await walk(first, LYRA.id, 1, 1)).toEqual({ ok: true });
    expect(await walk(first, LYRA.id, 4, 1)).toMatchObject({ ok: false });
    expect(await emitWithAck(gm, TABLE_EVENTS.newRound, { campaignId })).toEqual({ ok: true });
    expect(await walk(first, LYRA.id, 4, 1)).toEqual({ ok: true });
  });

  it("in combat, lets a combatant walk on its own turn only", async () => {
    const combat = (action: unknown) =>
      emitWithAck(gm, TABLE_EVENTS.combat, { campaignId, action });
    await combat({ type: "add", tokenIds: [LYRA.id, BRANN.id] });
    await combat({ type: "set-initiative", tokenId: LYRA.id, initiative: 5 });
    await combat({ type: "set-initiative", tokenId: BRANN.id, initiative: 18 });
    await combat({ type: "start" });
    expect(await walk(first, LYRA.id, 2, 1)).toMatchObject({
      ok: false,
      error: { code: "NOT_YOUR_TURN" },
    });
    expect(await walk(second, BRANN.id, 3, 2)).toEqual({ ok: true });
    await combat({ type: "next" });
    expect(await walk(first, LYRA.id, 2, 1)).toEqual({ ok: true });
  });

  it("lets only the GM give tokens, set speeds, Dash and give movement back", async () => {
    const forbidden = { ok: false, error: { code: "FORBIDDEN" } };
    const attempts: [string, unknown][] = [
      [TABLE_EVENTS.setTokenSpeed, { campaignId, tokenId: LYRA.id, speed: 60 }],
      [TABLE_EVENTS.newRound, { campaignId }],
      [TABLE_EVENTS.dash, { campaignId, tokenId: LYRA.id }],
      [
        TABLE_EVENTS.setTokenOwner,
        { campaignId, tokenId: BRANN.id, ownerId: DEMO_USERS.firstPlayer },
      ],
    ];
    for (const [event, payload] of attempts)
      expect(await emitWithAck(first, event, payload)).toMatchObject(forbidden);
  });

  it("refuses to give a token to someone who is not a player of the game", async () => {
    for (const ownerId of [DEMO_USERS.gameMaster, "stranger"])
      expect(
        await emitWithAck(gm, TABLE_EVENTS.setTokenOwner, {
          campaignId,
          tokenId: BRANN.id,
          ownerId,
        }),
      ).toMatchObject({ ok: false, error: { code: "OWNER_NOT_A_PLAYER" } });
  });

  it("shows a hidden token to its new owner only; the others get no signal at all", async () => {
    const othersMessages = recordMessages(second);
    const firstUpdate = nextPlayerView(first);
    const ack = await emitWithAck(gm, TABLE_EVENTS.addTokens, {
      campaignId,
      tokens: [
        {
          name: "Owl familiar",
          kind: "creature",
          position: { column: 11, row: 8 },
          isVisibleToPlayers: false,
          hitPoints: { current: 1, maximum: 1 },
          speed: 5,
          ownerId: DEMO_USERS.firstPlayer,
        },
      ],
    });
    expect(ack).toMatchObject({ ok: true });
    const owl = (await firstUpdate).tokens.find((token) => token.name === "Owl familiar");
    expect(owl).toMatchObject({
      isMine: true,
      health: { type: "exact", current: 1, maximum: 1 },
      movement: { speed: 5, left: 5 },
    });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(othersMessages).toEqual([]);
  });
});
