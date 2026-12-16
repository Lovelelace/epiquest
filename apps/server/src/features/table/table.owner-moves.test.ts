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

  it("gives each player their own view: their tokens marked, with movement", async () => {
    const own = await new Promise<unknown>((resolve) => {
      first.once(TABLE_EVENTS.playerView, resolve);
      void emitWithAck(first, TABLE_EVENTS.join, { campaignId, audience: "players" });
    });
    const view = playerTableViewSchema.parse(own);
    expect(view.tokens.find((token) => token.id === LYRA.id)).toMatchObject({
      isMine: true,
      movement: { speed: 30, used: 0 },
    });
    expect(view.tokens.find((token) => token.id === BRANN.id)).toMatchObject({
      isMine: false,
      movement: null,
    });
  });

  it("lets a player move their token, and everyone sees it", async () => {
    const gmUpdate = nextGmState(gm);
    const secondUpdate = nextPlayerView(second);
    const ack = await emitWithAck(first, TABLE_EVENTS.moveOwnToken, {
      campaignId,
      tokenId: LYRA.id,
      position: { column: 2, row: 2 },
    });
    expect(ack).toEqual({ ok: true });
    expect((await gmUpdate).tokens.find((token) => token.id === LYRA.id)).toMatchObject({
      position: { column: 2, row: 2 },
      movementUsed: 5,
    });
    expect((await secondUpdate).tokens.find((token) => token.id === LYRA.id)?.position).toEqual({
      column: 2,
      row: 2,
    });
  });

  it("refuses another player's token, and the GM's own move tool to a player", async () => {
    expect(
      await emitWithAck(first, TABLE_EVENTS.moveOwnToken, {
        campaignId,
        tokenId: BRANN.id,
        position: { column: 2, row: 2 },
      }),
    ).toMatchObject({ ok: false, error: { code: "NOT_YOUR_TOKEN" } });
    expect(
      await emitWithAck(first, TABLE_EVENTS.moveToken, {
        campaignId,
        tokenId: LYRA.id,
        position: { column: 2, row: 2 },
      }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("stops a token at its speed until the GM starts a new round", async () => {
    const move = (column: number) =>
      emitWithAck(first, TABLE_EVENTS.moveOwnToken, {
        campaignId,
        tokenId: LYRA.id,
        position: { column, row: 1 },
      });
    // The demo walls stand east of column 4 in rows 1 and 2: stay on row 1 west of it.
    expect(await move(4)).toEqual({ ok: true });
    expect(await move(1)).toEqual({ ok: true });
    expect(await move(4)).toMatchObject({ ok: false, error: { code: "NOT_ENOUGH_MOVEMENT" } });
    expect(await emitWithAck(gm, TABLE_EVENTS.newRound, { campaignId })).toEqual({ ok: true });
    expect(await move(4)).toEqual({ ok: true });
  });

  it("lets only the GM create tokens, give them, change their speed and start rounds", async () => {
    const forbidden = { ok: false, error: { code: "FORBIDDEN" } };
    expect(
      await emitWithAck(first, TABLE_EVENTS.setTokenSpeed, {
        campaignId,
        tokenId: LYRA.id,
        speed: 60,
      }),
    ).toMatchObject(forbidden);
    expect(await emitWithAck(first, TABLE_EVENTS.newRound, { campaignId })).toMatchObject(
      forbidden,
    );
    expect(
      await emitWithAck(first, TABLE_EVENTS.setTokenOwner, {
        campaignId,
        tokenId: BRANN.id,
        ownerId: DEMO_USERS.firstPlayer,
      }),
    ).toMatchObject(forbidden);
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
    const ack = await emitWithAck(gm, TABLE_EVENTS.createToken, {
      campaignId,
      name: "Owl familiar",
      kind: "creature",
      position: { column: 11, row: 8 },
      hitPointsMaximum: 1,
      speed: 5,
      isVisibleToPlayers: false,
      ownerId: DEMO_USERS.firstPlayer,
    });
    expect(ack).toEqual({ ok: true });
    const owl = (await firstUpdate).tokens.find((token) => token.name === "Owl familiar");
    expect(owl).toMatchObject({ isMine: true, health: { type: "exact", current: 1, maximum: 1 } });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(othersMessages).toEqual([]);
  });
});
