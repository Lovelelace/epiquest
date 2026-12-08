import { playerTableViewSchema, TABLE_EVENTS, type TableRoll } from "@epiquest/schemas";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Socket } from "socket.io-client";
import { DEMO_CAMPAIGN_ID, DEMO_USERS } from "./campaign-membership.js";
import { createDemoTableState } from "./demo-table.js";
import {
  emitWithAck,
  nextGmState,
  nextPlayerView,
  playerViewAtRevision,
  recordMessages,
  startTableTestApp,
  type TableTestApp,
} from "./table.test-helpers.js";

const demo = createDemoTableState();
const tokenNamed = (name: string) => demo.tokens.find((token) => token.name === name)!;
const GOBLIN = tokenNamed("Gobelin éclaireur");
const CHIEF = tokenNamed("Chef gobelin");
const campaignId = DEMO_CAMPAIGN_ID;

describe("TableGateway : synchronisation des actions du MJ", () => {
  let table: TableTestApp;
  let gm: Socket;
  let player: Socket;

  beforeEach(async () => {
    table = await startTableTestApp();
    gm = await table.connect(DEMO_USERS.gameMaster);
    player = await table.connect(DEMO_USERS.firstPlayer);
    const gmJoined = nextGmState(gm);
    const playerJoined = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.join, { campaignId, audience: "gm" });
    await emitWithAck(player, TABLE_EVENTS.join, { campaignId, audience: "players" });
    await Promise.all([gmJoined, playerJoined]);
  });

  afterEach(async () => {
    await table.close();
  });

  it("diffuse un déplacement au MJ et aux joueurs", async () => {
    const gmUpdate = nextGmState(gm);
    const playerUpdate = nextPlayerView(player);
    const ack = await emitWithAck(gm, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 3, row: 3 },
    });
    expect(ack).toEqual({ ok: true });
    expect((await gmUpdate).revision).toBe(1);
    const view = await playerUpdate;
    expect(view.tokens.find((token) => token.id === GOBLIN.id)?.position).toEqual({
      column: 3,
      row: 3,
    });
  });

  it("montre aux joueurs une créature dont la case vient d'être révélée", async () => {
    const wolf = tokenNamed("Loup");
    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.setFog, {
      campaignId,
      cells: [wolf.position],
      isRevealed: true,
    });
    expect((await playerUpdate).tokens.map((token) => token.id)).toContain(wolf.id);
  });

  it("envoie aux joueurs un état de santé approximatif, jamais les PV exacts", async () => {
    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.setHitPoints, {
      campaignId,
      tokenId: GOBLIN.id,
      current: 2,
    });
    const goblin = (await playerUpdate).tokens.find((token) => token.id === GOBLIN.id);
    expect(goblin?.health).toEqual({ type: "approximate", status: "bloodied" });
  });

  it("diffuse un jet public tiré par le serveur", async () => {
    const playerUpdate = nextPlayerView(player);
    const ack = await emitWithAck(gm, TABLE_EVENTS.roll, {
      campaignId,
      label: "Initiative",
      expression: "1d20+2",
      visibility: "public",
    });
    expect(ack).toMatchObject({ ok: true, roll: { label: "Initiative", visibility: "public" } });
    const [roll] = (await playerUpdate).rolls;
    expect(roll?.label).toBe("Initiative");
    // L'accusé porte le jet tel qu'il est rangé dans l'historique.
    expect({ ...roll, visibility: "public" }).toEqual((ack as { roll: TableRoll }).roll);
    expect(roll?.expression).toBe("1d20 + 2");
    const die = roll?.groups[0]?.rolls[0] ?? 0;
    expect(roll?.total).toBe(die + 2);
    expect(roll?.detail).toBe(`1d20 [${die}] + 2 = ${die + 2}`);
  });

  it("lance toute la notation du moteur : avantage, dés gardés", async () => {
    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.roll, {
      campaignId,
      label: "Attaque",
      expression: "2d20kh1 + 5",
      visibility: "public",
    });
    const [roll] = (await playerUpdate).rolls;
    expect(roll?.groups[0]).toMatchObject({ count: 2, sides: 20 });
    expect(roll?.groups[0]?.kept.filter(Boolean)).toHaveLength(1);
  });

  it("n'envoie jamais un jet secret aux joueurs, ni même un signal", async () => {
    const received = recordMessages(player);
    const gmSecret = nextGmState(gm);
    await emitWithAck(gm, TABLE_EVENTS.roll, {
      campaignId,
      label: "JET-SECRET Discrétion",
      expression: "1d20+6",
      visibility: "gm",
    });
    expect((await gmSecret).rolls.map((roll) => roll.label)).toEqual(["JET-SECRET Discrétion"]);

    // Une action publique ensuite (révision 2) : les messages d'une connexion arrivent dans
    // l'ordre, donc tout message causé par le jet secret serait reçu avant celui-ci.
    const publicUpdate = playerViewAtRevision(player, 2);
    await emitWithAck(gm, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 3, row: 2 },
    });
    await publicUpdate;
    expect(received.map((message) => revisionOf(message.payload))).toEqual([2]);
    expect(JSON.stringify(received)).not.toContain("JET-SECRET");
  });

  it("n'envoie rien aux joueurs quand un jeton caché se déplace", async () => {
    const received = recordMessages(player);
    await emitWithAck(gm, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: CHIEF.id,
      position: { column: 2, row: 1 },
    });
    const publicUpdate = playerViewAtRevision(player, 2);
    await emitWithAck(gm, TABLE_EVENTS.setHitPoints, {
      campaignId,
      tokenId: GOBLIN.id,
      current: 6,
    });
    const view = await publicUpdate;
    expect(received.map((message) => revisionOf(message.payload))).toEqual([2]);
    expect(view.tokens.map((token) => token.id)).not.toContain(CHIEF.id);
  });

  it("diffuse un mur posé dans la zone révélée, et rien pour un mur dans le brouillard", async () => {
    const received = recordMessages(player);
    // Case (11, 8) et ses voisines sont dans le brouillard : les joueurs ne doivent rien recevoir.
    const hiddenWall = { orientation: "vertical", column: 11, row: 8 } as const;
    expect(
      await emitWithAck(gm, TABLE_EVENTS.setWalls, {
        campaignId,
        walls: [hiddenWall],
        isPresent: true,
      }),
    ).toEqual({ ok: true });

    const seenWall = { orientation: "horizontal", column: 0, row: 1 } as const;
    const publicUpdate = playerViewAtRevision(player, 2);
    await emitWithAck(gm, TABLE_EVENTS.setWalls, {
      campaignId,
      walls: [seenWall],
      isPresent: true,
    });
    const view = await publicUpdate;
    expect(received.map((message) => revisionOf(message.payload))).toEqual([2]);
    expect(view.map.walls).toContainEqual(seenWall);
    expect(view.map.walls).not.toContainEqual(hiddenWall);
  });

  it("refuse à un joueur de poser un mur", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.setWalls, {
      campaignId,
      walls: [{ orientation: "vertical", column: 1, row: 1 }],
      isPresent: true,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("refuse une action à un joueur", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 0, row: 0 },
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("refuse une action depuis la seconde fenêtre du MJ, en lecture seule", async () => {
    const secondWindow = await table.connect(DEMO_USERS.gameMaster);
    await emitWithAck(secondWindow, TABLE_EVENTS.join, { campaignId, audience: "players" });
    const ack = await emitWithAck(secondWindow, TABLE_EVENTS.setFog, {
      campaignId,
      cells: [{ column: 0, row: 0 }],
      isRevealed: false,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("refuse une action sur une table que la connexion n'a pas rejointe", async () => {
    const other = await table.connect(DEMO_USERS.gameMaster);
    const ack = await emitWithAck(other, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 0, row: 0 },
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "NOT_JOINED" } });
  });

  it("refuse un message mal formé", async () => {
    const ack = await emitWithAck(gm, TABLE_EVENTS.setHitPoints, {
      campaignId,
      tokenId: GOBLIN.id,
      current: -3,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_MESSAGE" } });
  });

  it("refuse une expression invalide avec le message du moteur", async () => {
    const ack = await emitWithAck(gm, TABLE_EVENTS.roll, {
      campaignId,
      label: "Jet",
      expression: "3d7",
      visibility: "public",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_DICE_NOTATION" } });
    expect(ack).not.toMatchObject({
      error: { message: "Cette expression de dés n'est pas valide." },
    });
  });

  it("renvoie l'erreur métier de l'action refusée", async () => {
    const ack = await emitWithAck(gm, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 50, row: 0 },
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "OUT_OF_MAP" } });
  });
});

function revisionOf(payload: unknown): number {
  return playerTableViewSchema.parse(payload).revision;
}

describe("TableGateway : jets des joueurs", () => {
  let table: TableTestApp;
  let gm: Socket;
  let player: Socket;

  beforeEach(async () => {
    table = await startTableTestApp();
    gm = await table.connect(DEMO_USERS.gameMaster);
    player = await table.connect(DEMO_USERS.firstPlayer);
    const gmJoined = nextGmState(gm);
    const playerJoined = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.join, { campaignId, audience: "gm" });
    await emitWithAck(player, TABLE_EVENTS.join, { campaignId, audience: "players" });
    await Promise.all([gmJoined, playerJoined]);
  });

  afterEach(async () => {
    await table.close();
  });

  it("tire le jet d'un joueur, le rend dans l'accusé et le diffuse à tous avec son auteur", async () => {
    const gmUpdate = nextGmState(gm);
    const playerUpdate = nextPlayerView(player);
    const ack = await emitWithAck(player, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Attaque",
      expression: "2d20kh1 + 5",
    });
    expect(ack).toMatchObject({
      ok: true,
      roll: {
        label: "Attaque",
        expression: "2d20kh1 + 5",
        visibility: "public",
        author: { id: DEMO_USERS.firstPlayer, name: "Joueur 1" },
      },
    });
    const sent = (ack as { roll: TableRoll }).roll;
    expect((await gmUpdate).rolls).toEqual([sent]);
    expect((await playerUpdate).rolls).toEqual([
      {
        id: sent.id,
        label: sent.label,
        expression: sent.expression,
        total: sent.total,
        groups: sent.groups,
        detail: sent.detail,
        author: sent.author,
        rolledAt: sent.rolledAt,
      },
    ]);
  });

  it("refuse à un joueur le jet du MJ (secret possible)", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.roll, {
      campaignId,
      label: "Triche",
      expression: "1d20",
      visibility: "gm",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("refuse le jet d'un joueur qui n'a pas rejoint la table", async () => {
    const other = await table.connect(DEMO_USERS.secondPlayer);
    const ack = await emitWithAck(other, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Jet",
      expression: "1d20",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "NOT_JOINED" } });
  });

  it("refuse une expression invalide avec le message du moteur", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Jet",
      expression: "1d6 / 0",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_DICE_NOTATION" } });
  });

  it("refuse un message de joueur qui choisit sa visibilité", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Jet",
      expression: "1d20",
      visibility: "gm",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_MESSAGE" } });
  });
});
