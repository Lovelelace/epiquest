import { playerTableViewSchema, TABLE_EVENTS, type TableRoll } from "@epiquest/schemas";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Socket } from "socket.io-client";
import { DEMO_CAMPAIGN_ID, DEMO_USERS } from "./campaign-membership.js";
import { InMemoryTableMaps } from "./table-maps.js";
import type { HitPointChange } from "./character-sheets.js";
import { InMemoryTableStateStore } from "./table-state.store.js";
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
const GOBLIN = tokenNamed("Goblin Scout");
const CHIEF = tokenNamed("Goblin Boss");
const campaignId = DEMO_CAMPAIGN_ID;

describe("TableGateway: placing a library map", () => {
  const crypt = {
    id: "7a2d2c8f-4d2b-4e66-8a1f-2b3c4d5e6f70",
    campaignId,
    name: "Crypt",
    columns: 8,
    rows: 6,
    walls: [],
    backgroundImageId: null,
    createdAt: "2026-12-16T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
  };
  let table: TableTestApp;
  let gm: Socket;
  let player: Socket;

  beforeEach(async () => {
    table = await startTableTestApp(undefined, undefined, new InMemoryTableMaps([crypt]));
    gm = await table.connect(DEMO_USERS.gameMaster);
    player = await table.connect(DEMO_USERS.firstPlayer);
    const joined = Promise.all([nextGmState(gm), nextPlayerView(player)]);
    await emitWithAck(gm, TABLE_EVENTS.join, { campaignId, audience: "gm" });
    await emitWithAck(player, TABLE_EVENTS.join, { campaignId, audience: "players" });
    await joined;
  });

  afterEach(async () => {
    await table.close();
  });

  it("places the map for everyone, with the fog starting over", async () => {
    const publicUpdate = nextPlayerView(player);
    expect(await emitWithAck(gm, TABLE_EVENTS.loadMap, { campaignId, mapId: crypt.id })).toEqual({
      ok: true,
    });
    const view = await publicUpdate;
    expect(view.map).toMatchObject({ name: "Crypt", columns: 8, rows: 6, background: null });
    expect(view.revealedCells).toEqual([]);
  });

  it("refuses a map that is not in the library, and a player placing one", async () => {
    const missing = { campaignId, mapId: "11111111-1111-4111-8111-111111111111" };
    expect(await emitWithAck(gm, TABLE_EVENTS.loadMap, missing)).toMatchObject({
      ok: false,
      error: { code: "MAP_NOT_FOUND" },
    });
    expect(
      await emitWithAck(player, TABLE_EVENTS.loadMap, { campaignId, mapId: crypt.id }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });
});

describe("TableGateway: synchronizing GM actions", () => {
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

  it("broadcasts a move to the GM and the players", async () => {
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

  it("shows players a creature whose cell was just revealed", async () => {
    const wolf = tokenNamed("Wolf");
    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.setFog, {
      campaignId,
      cells: [wolf.position],
      isRevealed: true,
    });
    expect((await playerUpdate).tokens.map((token) => token.id)).toContain(wolf.id);
  });

  it("sends players an approximate health status, never the exact HP", async () => {
    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.setHitPoints, {
      campaignId,
      tokenId: GOBLIN.id,
      current: 2,
    });
    const goblin = (await playerUpdate).tokens.find((token) => token.id === GOBLIN.id);
    expect(goblin?.health).toEqual({ type: "approximate", status: "bloodied" });
  });

  it("broadcasts a public roll made by the server", async () => {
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
    // The acknowledgement carries the roll as it is stored in the history.
    expect({ ...roll, visibility: "public" }).toEqual((ack as { roll: TableRoll }).roll);
    expect(roll?.expression).toBe("1d20 + 2");
    const die = roll?.groups[0]?.rolls[0] ?? 0;
    expect(roll?.total).toBe(die + 2);
    expect(roll?.detail).toBe(`1d20 [${die}] + 2 = ${die + 2}`);
  });

  it("rolls the engine's full notation: advantage, kept dice", async () => {
    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.roll, {
      campaignId,
      label: "Attack",
      expression: "2d20kh1 + 5",
      visibility: "public",
    });
    const [roll] = (await playerUpdate).rolls;
    expect(roll?.groups[0]).toMatchObject({ count: 2, sides: 20 });
    expect(roll?.groups[0]?.kept.filter(Boolean)).toHaveLength(1);
  });

  it("never sends a secret roll to players, not even a signal", async () => {
    const received = recordMessages(player);
    const gmSecret = nextGmState(gm);
    await emitWithAck(gm, TABLE_EVENTS.roll, {
      campaignId,
      label: "SECRET-ROLL Stealth",
      expression: "1d20+6",
      visibility: "gm",
    });
    expect((await gmSecret).rolls.map((roll) => roll.label)).toEqual(["SECRET-ROLL Stealth"]);

    // Then a public action (revision 2): a connection's messages arrive in order, so any
    // message caused by the secret roll would be received before this one.
    const publicUpdate = playerViewAtRevision(player, 2);
    await emitWithAck(gm, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 3, row: 2 },
    });
    await publicUpdate;
    expect(received.map((message) => revisionOf(message.payload))).toEqual([2]);
    expect(JSON.stringify(received)).not.toContain("SECRET-ROLL");
  });

  it("sends nothing to players when a hidden token moves", async () => {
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

  it("broadcasts a wall placed in the revealed area, and nothing for a wall in the fog", async () => {
    const received = recordMessages(player);
    // Cell (11, 8) and its neighbors are in the fog: players must receive nothing.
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

  it("refuses to let a player place a wall", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.setWalls, {
      campaignId,
      walls: [{ orientation: "vertical", column: 1, row: 1 }],
      isPresent: true,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("broadcasts a door the GM opens where players can see it", async () => {
    const edge = { orientation: "horizontal", column: 0, row: 1 } as const;
    await emitWithAck(gm, TABLE_EVENTS.setWalls, {
      campaignId,
      walls: [{ ...edge, door: { isOpen: false } }],
      isPresent: true,
    });
    const publicUpdate = playerViewAtRevision(player, 2);
    expect(await emitWithAck(gm, TABLE_EVENTS.setDoor, { campaignId, edge, isOpen: true })).toEqual(
      { ok: true },
    );
    expect((await publicUpdate).map.walls).toContainEqual({ ...edge, door: { isOpen: true } });
  });

  it("refuses to open a door that does not exist, or to let a player open one", async () => {
    const message = {
      campaignId,
      edge: { orientation: "vertical", column: 2, row: 2 },
      isOpen: true,
    };
    expect(await emitWithAck(gm, TABLE_EVENTS.setDoor, message)).toMatchObject({
      ok: false,
      error: { code: "DOOR_NOT_FOUND" },
    });
    expect(await emitWithAck(player, TABLE_EVENTS.setDoor, message)).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
  });

  it("reveals to players what the characters see once the GM turns the fog automatic", async () => {
    const publicUpdate = playerViewAtRevision(player, 1);
    expect(
      await emitWithAck(gm, TABLE_EVENTS.setFogMode, { campaignId, mode: "automatic" }),
    ).toEqual({ ok: true });
    expect((await publicUpdate).revealedCells.length).toBeGreaterThan(demo.revealedCells.length);
  });

  it("refuses an action from a player", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 0, row: 0 },
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("refuses an action from the GM's read-only second window", async () => {
    const secondWindow = await table.connect(DEMO_USERS.gameMaster);
    await emitWithAck(secondWindow, TABLE_EVENTS.join, { campaignId, audience: "players" });
    const ack = await emitWithAck(secondWindow, TABLE_EVENTS.setFog, {
      campaignId,
      cells: [{ column: 0, row: 0 }],
      isRevealed: false,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("refuses an action on a table the connection has not joined", async () => {
    const other = await table.connect(DEMO_USERS.gameMaster);
    const ack = await emitWithAck(other, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 0, row: 0 },
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "NOT_JOINED" } });
  });

  it("rejects a malformed message", async () => {
    const ack = await emitWithAck(gm, TABLE_EVENTS.setHitPoints, {
      campaignId,
      tokenId: GOBLIN.id,
      current: -3,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_MESSAGE" } });
  });

  it("rejects an invalid expression with the engine's message", async () => {
    const ack = await emitWithAck(gm, TABLE_EVENTS.roll, {
      campaignId,
      label: "Roll",
      expression: "3d7",
      visibility: "public",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_DICE_NOTATION" } });
    expect(ack).not.toMatchObject({
      error: { message: "This dice expression is not valid." },
    });
  });

  it("returns the domain error of the rejected action", async () => {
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

describe("TableGateway: combat", () => {
  let table: TableTestApp;
  let gm: Socket;
  let player: Socket;
  const LYRA = tokenNamed("Lyra");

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

  it("rolls initiative on the server and shares the turn order with players", async () => {
    await emitWithAck(gm, TABLE_EVENTS.combat, {
      campaignId,
      action: { type: "add", tokenIds: [LYRA.id, CHIEF.id] },
    });
    const ack = await emitWithAck(gm, TABLE_EVENTS.rollInitiative, {
      campaignId,
      tokenId: LYRA.id,
      modifier: 3,
    });
    const roll = (ack as { roll: TableRoll }).roll;
    expect(roll).toMatchObject({ label: "Initiative: Lyra", expression: "1d20 + 3" });
    expect(roll.visibility).toBe("public");

    const secret = await emitWithAck(gm, TABLE_EVENTS.rollInitiative, {
      campaignId,
      tokenId: CHIEF.id,
      modifier: 0,
    });
    expect((secret as { roll: TableRoll }).roll.visibility).toBe("gm");

    const playerUpdate = nextPlayerView(player);
    const gmUpdate = nextGmState(gm);
    expect(
      await emitWithAck(gm, TABLE_EVENTS.combat, { campaignId, action: { type: "start" } }),
    ).toEqual({ ok: true });
    expect((await gmUpdate).combat?.round).toBe(1);
    const view = await playerUpdate;
    expect(view.combat?.combatants).toEqual([{ tokenId: LYRA.id, initiative: roll.total }]);
    expect(JSON.stringify(view)).not.toContain(CHIEF.id);
  });

  it("places hidden monsters and returns their ids, without telling players", async () => {
    const received = recordMessages(player);
    const gmUpdate = nextGmState(gm);
    const ack = await emitWithAck(gm, TABLE_EVENTS.addTokens, {
      campaignId,
      tokens: [
        {
          name: "Orc 1",
          kind: "creature",
          position: { column: 1, row: 0 },
          hitPoints: { current: 15, maximum: 15 },
          monster: "orc",
          initiativeBonus: 1,
        },
      ],
    });
    const ids = (ack as { tokenIds: string[] }).tokenIds;
    expect(ids).toHaveLength(1);
    const orc = (await gmUpdate).tokens.find((token) => token.id === ids[0]);
    expect(orc).toMatchObject({ name: "Orc 1", isVisibleToPlayers: false, monster: "orc" });
    expect(received).toEqual([]);

    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.setTokenVisibility, {
      campaignId,
      tokenId: ids[0],
      isVisibleToPlayers: true,
    });
    const shown = (await playerUpdate).tokens.find((token) => token.id === ids[0]);
    expect(shown).toEqual({
      id: ids[0],
      name: "Orc 1",
      kind: "creature",
      position: { column: 1, row: 0 },
      health: { type: "approximate", status: "unharmed" },
      conditions: [],
      isMine: false,
      movement: null,
    });
  });

  it("shows players the conditions of the tokens they see", async () => {
    const playerUpdate = nextPlayerView(player);
    const ack = await emitWithAck(gm, TABLE_EVENTS.setCondition, {
      campaignId,
      tokenId: GOBLIN.id,
      condition: "prone",
      isActive: true,
    });
    expect(ack).toEqual({ ok: true });
    const goblin = (await playerUpdate).tokens.find((token) => token.id === GOBLIN.id);
    expect(goblin?.conditions).toEqual(["prone"]);
  });

  it("refuses combat actions from a player", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.combat, {
      campaignId,
      action: { type: "add", tokenIds: [LYRA.id] },
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("returns the combat's domain error", async () => {
    const ack = await emitWithAck(gm, TABLE_EVENTS.rollInitiative, {
      campaignId,
      tokenId: LYRA.id,
      modifier: 0,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "NO_COMBAT" } });
  });
});

describe("TableGateway: characters and attacks", () => {
  const SHEET_ID = "c0c0c0c0-0000-4000-8000-000000000001";
  let written: { characterId: string; change: HitPointChange }[];
  let table: TableTestApp;
  let gm: Socket;
  let player: Socket;

  beforeEach(async () => {
    written = [];
    table = await startTableTestApp({
      changeHitPoints: (_campaignId, characterId, change) => {
        written.push({ characterId, change });
        return Promise.resolve();
      },
      find: (_campaignId, id) =>
        Promise.resolve(
          id === SHEET_ID
            ? {
                id: SHEET_ID,
                ownerId: DEMO_USERS.firstPlayer,
                name: "Mira",
                hitPoints: { current: 9, maximum: 11 },
                armorClass: 17,
                initiativeBonus: 2,
                speed: 25,
                attacks: [
                  { name: "Mace", attackBonus: 4, damage: "1d6 + 2", damageType: "bludgeoning" },
                ],
                saves: { str: 1, dex: 0, con: 2, int: 0, wis: 5, cha: 3 },
              }
            : null,
        ),
    });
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

  it("puts a character on the map from its sheet, without sheet details for players", async () => {
    const gmUpdate = nextGmState(gm);
    const playerUpdate = nextPlayerView(player);
    const ack = await emitWithAck(gm, TABLE_EVENTS.addCharacter, {
      campaignId,
      characterId: SHEET_ID,
      position: { column: 0, row: 2 },
    });
    const [tokenId] = (ack as { tokenIds: string[] }).tokenIds;
    expect((await gmUpdate).tokens.find((token) => token.id === tokenId)).toMatchObject({
      name: "Mira",
      kind: "character",
      hitPoints: { current: 9, maximum: 11 },
      armorClass: 17,
      initiativeBonus: 2,
      characterId: SHEET_ID,
    });
    const seen = (await playerUpdate).tokens.find((token) => token.id === tokenId);
    expect(seen).toEqual({
      id: tokenId,
      name: "Mira",
      kind: "character",
      position: { column: 0, row: 2 },
      health: { type: "exact", current: 9, maximum: 11 },
      conditions: [],
      // Its player brought it: the token is theirs at once.
      isMine: true,
      movement: { speed: 25, left: 25 },
    });
  });

  it("writes the damage and healing of a character token on its sheet", async () => {
    const added = await emitWithAck(gm, TABLE_EVENTS.addCharacter, {
      campaignId,
      characterId: SHEET_ID,
      position: { column: 0, row: 4 },
    });
    const [tokenId] = (added as { tokenIds: string[] }).tokenIds;
    await emitWithAck(gm, TABLE_EVENTS.setHitPoints, { campaignId, tokenId, current: 4 });
    await emitWithAck(gm, TABLE_EVENTS.setHitPoints, { campaignId, tokenId, current: 10 });
    // A creature's hit points stay on the table.
    await emitWithAck(gm, TABLE_EVENTS.setHitPoints, {
      campaignId,
      tokenId: GOBLIN.id,
      current: 2,
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(written).toEqual([
      { characterId: SHEET_ID, change: { type: "damage", amount: 5 } },
      { characterId: SHEET_ID, change: { type: "heal", amount: 6 } },
    ]);
  });

  it("refuses an unknown character", async () => {
    const ack = await emitWithAck(gm, TABLE_EVENTS.addCharacter, {
      campaignId,
      characterId: "c0c0c0c0-0000-4000-8000-000000000099",
      position: { column: 0, row: 2 },
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "CHARACTER_NOT_FOUND" } });
  });

  it("resolves an attack on the server and broadcasts both rolls", async () => {
    const added = await emitWithAck(gm, TABLE_EVENTS.addCharacter, {
      campaignId,
      characterId: SHEET_ID,
      position: { column: 0, row: 2 },
    });
    const [miraId] = (added as { tokenIds: string[] }).tokenIds;
    // Revision 1 placed Mira; the attack makes revision 2.
    const playerUpdate = playerViewAtRevision(player, 2);
    const ack = await emitWithAck(gm, TABLE_EVENTS.attack, {
      campaignId,
      attackerId: miraId,
      attackIndex: 0,
      targetId: GOBLIN.id,
      mode: "normal",
      visibility: "public",
      applyDamage: true,
    });
    expect(ack).toMatchObject({ ok: true, attack: { attackRoll: { expression: "1d20 + 4" } } });
    const view = await playerUpdate;
    const labels = view.rolls.map((roll) => roll.label);
    expect(labels[0]).toMatch(/^Mira attacks Goblin Scout: Mace \((hit|miss|critical hit)\)$/);
    expect(labels).toHaveLength((ack as { attack: { isHit: boolean } }).attack.isHit ? 2 : 1);
  });

  it("resolves a group saving throw on the server and shares the public rolls", async () => {
    const playerUpdate = playerViewAtRevision(player, 1);
    const ack = await emitWithAck(gm, TABLE_EVENTS.save, {
      campaignId,
      label: "Fireball",
      tokenIds: [tokenNamed("Lyra").id, GOBLIN.id, CHIEF.id],
      ability: "dex",
      dc: 15,
      damage: "8d6",
      damageType: "fire",
      onSuccess: "half",
      applyDamage: true,
      visibility: "public",
    });
    expect(ack).toMatchObject({ ok: true, save: { results: expect.any(Array) } });
    const view = await playerUpdate;
    const labels = view.rolls.map((roll) => roll.label);
    expect(labels).toContain("Fireball: damage (fire)");
    expect(labels.some((label) => label.startsWith("Goblin Scout: Dexterity save, DC 15"))).toBe(
      true,
    );
    // The hidden boss's save stays with the GM.
    expect(JSON.stringify(view)).not.toContain("Goblin Boss");
  });

  it("refuses an attack from a player", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.attack, {
      campaignId,
      attackerId: GOBLIN.id,
      attackIndex: 0,
      targetId: GOBLIN.id,
      mode: "normal",
      visibility: "public",
      applyDamage: true,
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });
});

describe("TableGateway: player rolls", () => {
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

  it("makes a player's roll, returns it in the acknowledgement and broadcasts it to all with its author", async () => {
    const gmUpdate = nextGmState(gm);
    const playerUpdate = nextPlayerView(player);
    const ack = await emitWithAck(player, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Attack",
      expression: "2d20kh1 + 5",
    });
    expect(ack).toMatchObject({
      ok: true,
      roll: {
        label: "Attack",
        expression: "2d20kh1 + 5",
        visibility: "public",
        author: { id: DEMO_USERS.firstPlayer, name: "Player 1" },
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

  it("refuses the GM roll (which can be secret) to a player", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.roll, {
      campaignId,
      label: "Cheat",
      expression: "1d20",
      visibility: "gm",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("rejects a roll from a player who has not joined the table", async () => {
    const other = await table.connect(DEMO_USERS.secondPlayer);
    const ack = await emitWithAck(other, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Roll",
      expression: "1d20",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "NOT_JOINED" } });
  });

  it("rejects an invalid expression with the engine's message", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Roll",
      expression: "1d6 / 0",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_DICE_NOTATION" } });
  });

  it("rejects a player message that chooses its own visibility", async () => {
    const ack = await emitWithAck(player, TABLE_EVENTS.playerRoll, {
      campaignId,
      label: "Roll",
      expression: "1d20",
      visibility: "gm",
    });
    expect(ack).toMatchObject({ ok: false, error: { code: "INVALID_MESSAGE" } });
  });
});

describe("TableGateway: chat", () => {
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

  it("shares a player's message with the whole table", async () => {
    const gmUpdate = nextGmState(gm);
    const playerUpdate = nextPlayerView(player);
    expect(
      await emitWithAck(player, TABLE_EVENTS.chat, { campaignId, text: "  I open the door. " }),
    ).toEqual({
      ok: true,
    });
    const [message] = (await playerUpdate).chat;
    expect(message).toMatchObject({ text: "I open the door.", speaker: null });
    expect(message?.author.id).toBe(DEMO_USERS.firstPlayer);
    expect((await gmUpdate).chat[0]?.to).toBe("everyone");
  });

  it("keeps a whisper to the GM away from the players, not even a signal", async () => {
    const received = recordMessages(player);
    const gmUpdate = nextGmState(gm);
    await emitWithAck(player, TABLE_EVENTS.chat, {
      campaignId,
      text: "WHISPER I pocket the gem.",
      to: "gm",
    });
    expect((await gmUpdate).chat.map((message) => message.to)).toEqual(["gm"]);

    const publicUpdate = playerViewAtRevision(player, 2);
    await emitWithAck(gm, TABLE_EVENTS.chat, { campaignId, text: "Roll for initiative!" });
    expect((await publicUpdate).chat.map((message) => message.text)).toEqual([
      "Roll for initiative!",
    ]);
    expect(received.map((message) => revisionOf(message.payload))).toEqual([2]);
    expect(JSON.stringify(received)).not.toContain("WHISPER");
  });

  it("lets the GM speak as a token, and only the GM", async () => {
    const playerUpdate = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.chat, {
      campaignId,
      text: "You shall not pass!",
      speakerTokenId: CHIEF.id,
    });
    expect((await playerUpdate).chat[0]?.speaker).toBe("Goblin Boss");
    expect(
      await emitWithAck(player, TABLE_EVENTS.chat, {
        campaignId,
        text: "Hi",
        speakerTokenId: GOBLIN.id,
      }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("rejects an empty or too long message", async () => {
    for (const text of ["   ", "x".repeat(501)]) {
      expect(await emitWithAck(player, TABLE_EVENTS.chat, { campaignId, text })).toMatchObject({
        ok: false,
        error: { code: "INVALID_MESSAGE" },
      });
    }
  });
});

describe("TableGateway: areas of effect", () => {
  let table: TableTestApp;
  let gm: Socket;
  let player: Socket;
  const fireball = {
    label: "Fireball",
    shape: "sphere",
    origin: { column: 4, row: 3 },
    toward: { column: 4, row: 3 },
    size: 20,
    isVisibleToPlayers: true,
  };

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

  it("draws an area for everyone and erases it", async () => {
    const playerUpdate = nextPlayerView(player);
    const ack = await emitWithAck(gm, TABLE_EVENTS.placeTemplate, {
      campaignId,
      template: fireball,
    });
    expect(ack).toMatchObject({ ok: true, templateId: expect.any(String) });
    const templateId = (ack as { templateId: string }).templateId;
    expect((await playerUpdate).templates).toEqual([
      {
        id: templateId,
        label: "Fireball",
        shape: "sphere",
        origin: fireball.origin,
        toward: fireball.toward,
        size: 20,
      },
    ]);
    const erased = nextPlayerView(player);
    await emitWithAck(gm, TABLE_EVENTS.removeTemplate, { campaignId, templateId });
    expect((await erased).templates).toEqual([]);
  });

  it("keeps a hidden area away from players, not even a signal", async () => {
    const received = recordMessages(player);
    const gmUpdate = nextGmState(gm);
    await emitWithAck(gm, TABLE_EVENTS.placeTemplate, {
      campaignId,
      template: { ...fireball, label: "HIDDEN-TRAP", isVisibleToPlayers: false },
    });
    expect((await gmUpdate).templates.map((template) => template.label)).toEqual(["HIDDEN-TRAP"]);
    const publicUpdate = playerViewAtRevision(player, 2);
    await emitWithAck(gm, TABLE_EVENTS.chat, { campaignId, text: "Hm." });
    await publicUpdate;
    expect(received.map((message) => revisionOf(message.payload))).toEqual([2]);
    expect(JSON.stringify(received)).not.toContain("HIDDEN-TRAP");
  });

  it("refuses an area from a player, off the map, or of an odd size", async () => {
    expect(
      await emitWithAck(player, TABLE_EVENTS.placeTemplate, { campaignId, template: fireball }),
    ).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(
      await emitWithAck(gm, TABLE_EVENTS.placeTemplate, {
        campaignId,
        template: { ...fireball, origin: { column: 40, row: 0 } },
      }),
    ).toMatchObject({ ok: false, error: { code: "OUT_OF_MAP" } });
    expect(
      await emitWithAck(gm, TABLE_EVENTS.placeTemplate, {
        campaignId,
        template: { ...fireball, size: 12 },
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_MESSAGE" } });
  });
});

describe("TableGateway: pings", () => {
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

  const nextPing = (socket: Socket) =>
    new Promise<unknown>((resolve) => socket.once(TABLE_EVENTS.pinged, resolve));

  it("shows a player's ping to the GM and the players, without changing the state", async () => {
    const received = recordMessages(gm);
    const toGm = nextPing(gm);
    const toPlayer = nextPing(player);
    const position = { column: 2, row: 1 };
    expect(await emitWithAck(player, TABLE_EVENTS.ping, { campaignId, position })).toEqual({
      ok: true,
    });
    for (const ping of await Promise.all([toGm, toPlayer])) {
      expect(ping).toMatchObject({ position, author: { id: DEMO_USERS.firstPlayer } });
    }
    expect(received.map((message) => message.event)).toEqual([TABLE_EVENTS.pinged]);
  });

  it("refuses a ping off the map, or too soon after the last one", async () => {
    expect(
      await emitWithAck(player, TABLE_EVENTS.ping, {
        campaignId,
        position: { column: 99, row: 0 },
      }),
    ).toMatchObject({ ok: false, error: { code: "OUT_OF_MAP" } });
    const position = { column: 0, row: 0 };
    expect(await emitWithAck(player, TABLE_EVENTS.ping, { campaignId, position })).toEqual({
      ok: true,
    });
    expect(await emitWithAck(player, TABLE_EVENTS.ping, { campaignId, position })).toMatchObject({
      ok: false,
      error: { code: "TOO_FAST" },
    });
  });
});

describe("TableGateway: journal", () => {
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

  it("keeps a draft entry from the players, then shares it", async () => {
    const received = recordMessages(player);
    const gmUpdate = nextGmState(gm);
    const draft = { title: "SECRET-LETTER", body: "Meet me at the old mill.", isShared: false };
    const ack = await emitWithAck(gm, TABLE_EVENTS.saveHandout, { campaignId, handout: draft });
    expect(ack).toMatchObject({ ok: true, handoutId: expect.any(String) });
    const handoutId = (ack as { handoutId: string }).handoutId;
    expect((await gmUpdate).handouts).toEqual([{ id: handoutId, ...draft }]);

    const shared = playerViewAtRevision(player, 2);
    await emitWithAck(gm, TABLE_EVENTS.saveHandout, {
      campaignId,
      handout: { ...draft, id: handoutId, title: "A letter", isShared: true },
    });
    expect((await shared).handouts).toEqual([
      { id: handoutId, title: "A letter", body: "Meet me at the old mill." },
    ]);
    expect(received.map((message) => revisionOf(message.payload))).toEqual([2]);
    expect(JSON.stringify(received)).not.toContain("SECRET-LETTER");
  });

  it("refuses an unknown id, a player's entry and deletes an entry", async () => {
    const handout = { title: "Notes", body: "", isShared: true };
    expect(
      await emitWithAck(gm, TABLE_EVENTS.saveHandout, {
        campaignId,
        handout: { ...handout, id: "00000000-0000-4000-8000-00000000beef" },
      }),
    ).toMatchObject({ ok: false, error: { code: "HANDOUT_NOT_FOUND" } });
    expect(
      await emitWithAck(player, TABLE_EVENTS.saveHandout, { campaignId, handout }),
    ).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    const { handoutId } = (await emitWithAck(gm, TABLE_EVENTS.saveHandout, {
      campaignId,
      handout,
    })) as {
      handoutId: string;
    };
    // Revision 1 shared the entry, revision 2 deletes it.
    const removed = playerViewAtRevision(player, 2);
    expect(await emitWithAck(gm, TABLE_EVENTS.removeHandout, { campaignId, handoutId })).toEqual({
      ok: true,
    });
    expect((await removed).handouts).toEqual([]);
  });
});

describe("TableGateway: a campaign without a table yet", () => {
  let table: TableTestApp;

  beforeEach(async () => {
    table = await startTableTestApp(undefined, new InMemoryTableStateStore([]));
  });

  afterEach(async () => {
    await table.close();
  });

  it("gets an empty table under fog at its first connection, kept for the next ones", async () => {
    const gm = await table.connect(DEMO_USERS.gameMaster);
    const gmJoined = nextGmState(gm);
    expect(await emitWithAck(gm, TABLE_EVENTS.join, { campaignId, audience: "gm" })).toEqual({
      ok: true,
    });
    const state = await gmJoined;
    expect(state).toMatchObject({ revision: 0, tokens: [], revealedCells: [], combat: null });
    expect(state.map).toMatchObject({ columns: 20, rows: 15, walls: [] });

    const player = await table.connect(DEMO_USERS.firstPlayer);
    const playerJoined = nextPlayerView(player);
    await emitWithAck(player, TABLE_EVENTS.join, { campaignId, audience: "players" });
    expect((await playerJoined).map.name).toBe(state.map.name);
  });

  it("still refuses someone who is not in the campaign", async () => {
    // A name sent by the client is no identity unless it is a demo user (real games use the
    // session cookie, see table.accounts.test.ts).
    const stranger = await table.connect("someone-else");
    expect(
      await emitWithAck(stranger, TABLE_EVENTS.join, { campaignId, audience: "players" }),
    ).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    });
  });
});

describe("TableGateway: save points", () => {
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

  it("saves the table, lets it change, then brings everyone back to the save point", async () => {
    const saved = await emitWithAck(gm, TABLE_EVENTS.saveSnapshot, {
      campaignId,
      name: "Before the ambush",
    });
    expect(saved).toMatchObject({ ok: true, snapshotId: expect.any(String) });
    const snapshotId = (saved as { snapshotId: string }).snapshotId;
    expect(await emitWithAck(gm, TABLE_EVENTS.listSnapshots, { campaignId })).toMatchObject({
      ok: true,
      snapshots: [{ id: snapshotId, name: "Before the ambush" }],
    });

    await emitWithAck(gm, TABLE_EVENTS.moveToken, {
      campaignId,
      tokenId: GOBLIN.id,
      position: { column: 3, row: 2 },
    });
    // Revision 1 moved the goblin; the restore is revision 2, with the goblin back.
    const restored = playerViewAtRevision(player, 2);
    expect(await emitWithAck(gm, TABLE_EVENTS.restoreSnapshot, { campaignId, snapshotId })).toEqual(
      {
        ok: true,
      },
    );
    const goblin = (await restored).tokens.find((token) => token.id === GOBLIN.id);
    expect(goblin?.position).toEqual(GOBLIN.position);
  });

  it("deletes a save point and refuses players and unknown ones", async () => {
    const { snapshotId } = (await emitWithAck(gm, TABLE_EVENTS.saveSnapshot, {
      campaignId,
      name: "Old",
    })) as {
      snapshotId: string;
    };
    expect(await emitWithAck(player, TABLE_EVENTS.listSnapshots, { campaignId })).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(await emitWithAck(gm, TABLE_EVENTS.deleteSnapshot, { campaignId, snapshotId })).toEqual({
      ok: true,
    });
    expect(
      await emitWithAck(gm, TABLE_EVENTS.restoreSnapshot, { campaignId, snapshotId }),
    ).toMatchObject({
      ok: false,
      error: { code: "SNAPSHOT_NOT_FOUND" },
    });
  });
});
