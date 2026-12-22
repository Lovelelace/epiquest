import { describe, expect, it } from "vitest";
import {
  joinTableMessageSchema,
  loadMapMessageSchema,
  playerTableViewSchema,
  rollMessageSchema,
  setDoorMessageSchema,
  setFogModeMessageSchema,
  setFogMessageSchema,
  setWallsMessageSchema,
  tableAckSchema,
  tableStateSchema,
  tableTokenSchema,
} from "./table.js";

const CAMPAIGN_ID = "6f1c1b7e-3c1a-4d55-9f0e-1a2b3c4d5e6f";
const GOBLIN_ID = "0b6f3f9c-8f7e-4a0f-b7f1-2d3c4b5a6978";

const goblin = {
  id: GOBLIN_ID,
  name: "Goblin",
  kind: "creature",
  position: { column: 2, row: 3 },
  isVisibleToPlayers: true,
  hitPoints: { current: 4, maximum: 7 },
  gmNotes: "Flees at 2 HP",
  monster: "goblin",
  initiativeBonus: 2,
  characterId: null,
  armorClass: 15,
  attacks: [{ name: "Scimitar", attackBonus: 4, damage: "1d6 + 2", damageType: "slashing" }],
  saves: { str: -1, dex: 2, con: 0, int: 0, wis: -1, cha: -1 },
  conditions: ["prone"],
  conditionRounds: [],
  ownerId: null,
  speed: 30,
  movementUsed: 0,
  extraMovement: 0,
};

const state = {
  campaignId: CAMPAIGN_ID,
  revision: 0,
  map: {
    name: "Clearing",
    columns: 10,
    rows: 8,
    walls: [],
    sourceMapId: null,
    backgroundImageId: null,
  },
  tokens: [goblin],
  revealedCells: [{ column: 2, row: 3 }],
  fogMode: "manual",
  rolls: [],
  combat: null,
  chat: [],
  templates: [],
  handouts: [],
};

describe("tableTokenSchema", () => {
  it("hides a token from players when visibility is not specified", () => {
    const withoutVisibility: Record<string, unknown> = { ...goblin };
    delete withoutVisibility.isVisibleToPlayers;
    expect(tableTokenSchema.parse(withoutVisibility).isVisibleToPlayers).toBe(false);
  });

  it("gives no monster and no initiative bonus to a token saved before they existed", () => {
    const older: Record<string, unknown> = { ...goblin };
    delete older.monster;
    delete older.initiativeBonus;
    delete older.characterId;
    delete older.armorClass;
    delete older.attacks;
    delete older.saves;
    expect(tableTokenSchema.parse(older)).toMatchObject({
      monster: null,
      initiativeBonus: 0,
      characterId: null,
      armorClass: null,
      attacks: [],
      saves: null,
    });
  });

  it("reads a token saved before owners and speeds existed: the GM's, 30 ft, full movement", () => {
    const older: Record<string, unknown> = { ...goblin };
    for (const field of ["ownerId", "speed", "movementUsed", "extraMovement"]) delete older[field];
    expect(tableTokenSchema.parse(older)).toMatchObject({
      ownerId: null,
      speed: 30,
      movementUsed: 0,
      extraMovement: 0,
    });
  });

  it("only accepts speeds in steps of 5 ft", () => {
    expect(tableTokenSchema.safeParse({ ...goblin, speed: 25 }).success).toBe(true);
    expect(tableTokenSchema.safeParse({ ...goblin, speed: 32 }).success).toBe(false);
  });

  it("rejects current HP above the maximum", () => {
    const result = tableTokenSchema.safeParse({ ...goblin, hitPoints: { current: 9, maximum: 7 } });
    expect(result.success).toBe(false);
  });
});

describe("tableStateSchema", () => {
  it("accepts a valid full state", () => {
    expect(tableStateSchema.parse(state)).toEqual(state);
  });

  it("gives an empty wall list to a state saved before walls existed", () => {
    const withoutWalls = { ...state, map: { name: "Clearing", columns: 10, rows: 8 } };
    expect(tableStateSchema.parse(withoutWalls).map.walls).toEqual([]);
  });

  it("gives a state saved before the map library a hand-drawn map and manual fog", () => {
    const older: Record<string, unknown> = {
      ...state,
      map: { name: "Clearing", columns: 10, rows: 8, walls: [] },
    };
    delete older.fogMode;
    const parsed = tableStateSchema.parse(older);
    expect(parsed.map).toMatchObject({ sourceMapId: null, backgroundImageId: null });
    expect(parsed.fogMode).toBe("manual");
  });

  it("gives no combat to a state saved before combats existed", () => {
    const withoutCombat: Record<string, unknown> = { ...state };
    delete withoutCombat.combat;
    expect(tableStateSchema.parse(withoutCombat).combat).toBeNull();
  });

  it("accepts a combat and rejects an initiative out of bounds", () => {
    const combat = {
      round: 1,
      currentTokenId: GOBLIN_ID,
      combatants: [{ tokenId: GOBLIN_ID, initiative: 14 }],
    };
    expect(tableStateSchema.parse({ ...state, combat }).combat).toEqual(combat);
    const tooHigh = { ...combat, combatants: [{ tokenId: GOBLIN_ID, initiative: 101 }] };
    expect(tableStateSchema.safeParse({ ...state, combat: tooHigh }).success).toBe(false);
  });

  it("rejects a wall with an unknown field", () => {
    const result = tableStateSchema.safeParse({
      ...state,
      map: { ...state.map, walls: [{ orientation: "vertical", column: 1, row: 1, height: 3 }] },
    });
    expect(result.success).toBe(false);
  });

  it("accepts a wall with a door and rejects a door without its state", () => {
    const door = { orientation: "vertical", column: 1, row: 1, door: { isOpen: false } };
    const withDoor = { ...state, map: { ...state.map, walls: [door] } };
    expect(tableStateSchema.parse(withDoor).map.walls).toEqual([door]);
    const unknown = { ...state, map: { ...state.map, walls: [{ ...door, door: {} }] } };
    expect(tableStateSchema.safeParse(unknown).success).toBe(false);
  });

  it("rejects a cell outside the grid bounds", () => {
    const result = tableStateSchema.safeParse({
      ...state,
      revealedCells: [{ column: -1, row: 0 }],
    });
    expect(result.success).toBe(false);
  });
});

describe("playerTableViewSchema", () => {
  const view = {
    campaignId: CAMPAIGN_ID,
    revision: 0,
    map: { name: "Clearing", columns: 10, rows: 8, walls: [], background: null },
    tokens: [
      {
        id: GOBLIN_ID,
        name: "Goblin",
        kind: "creature",
        position: { column: 2, row: 3 },
        health: { type: "approximate", status: "wounded" },
        conditions: [],
        isMine: false,
        movement: null,
      },
    ],
    revealedCells: state.revealedCells,
    rolls: [],
    combat: null,
    chat: [],
    templates: [],
    handouts: [],
    playersMoveTokens: false,
  };

  it("accepts a valid player view", () => {
    expect(playerTableViewSchema.parse(view)).toEqual(view);
  });

  it("accepts a masked background and rejects the GM's image id", () => {
    const background = { version: "0123456789abcdef" };
    const withBackground = { ...view, map: { ...view.map, background } };
    expect(playerTableViewSchema.parse(withBackground).map.background).toEqual(background);
    const leaked = {
      ...withBackground,
      map: { ...withBackground.map, backgroundImageId: GOBLIN_ID },
    };
    expect(playerTableViewSchema.safeParse(leaked).success).toBe(false);
    const badVersion = { ...view, map: { ...view.map, background: { version: "../x" } } };
    expect(playerTableViewSchema.safeParse(badVersion).success).toBe(false);
  });

  it("rejects a chat message carrying its recipient", () => {
    const leaked = {
      ...view,
      chat: [
        {
          id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5ee",
          author: { id: "p1", name: "Player 1" },
          speaker: null,
          text: "Psst",
          to: "gm",
          sentAt: "2026-12-15T10:00:00.000Z",
        },
      ],
    };
    expect(playerTableViewSchema.safeParse(leaked).success).toBe(false);
  });

  it("rejects a token carrying GM notes", () => {
    const leaked = { ...view, tokens: [{ ...view.tokens[0], gmNotes: "Flees at 2 HP" }] };
    expect(playerTableViewSchema.safeParse(leaked).success).toBe(false);
  });

  it("rejects a roll carrying a visibility", () => {
    const leaked = {
      ...view,
      rolls: [
        {
          id: "9d4c2a1b-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
          label: "Perception",
          notation: "1d20+2",
          dice: [12],
          modifier: 2,
          total: 14,
          visibility: "gm",
          rolledAt: "2026-11-24T12:00:00.000Z",
        },
      ],
    };
    expect(playerTableViewSchema.safeParse(leaked).success).toBe(false);
  });
});

describe("client → server messages", () => {
  it("accepts a request to join the player room", () => {
    const message = { campaignId: CAMPAIGN_ID, audience: "players" };
    expect(joinTableMessageSchema.parse(message)).toEqual(message);
  });

  it("rejects an unknown audience", () => {
    const result = joinTableMessageSchema.safeParse({ campaignId: CAMPAIGN_ID, audience: "all" });
    expect(result.success).toBe(false);
  });

  it("rejects a fog action without cells", () => {
    const result = setFogMessageSchema.safeParse({
      campaignId: CAMPAIGN_ID,
      cells: [],
      isRevealed: true,
    });
    expect(result.success).toBe(false);
  });

  it("accepts placing walls and rejects an unknown orientation", () => {
    const message = {
      campaignId: CAMPAIGN_ID,
      walls: [{ orientation: "horizontal", column: 2, row: 3 }],
      isPresent: true,
    };
    expect(setWallsMessageSchema.parse(message)).toEqual(message);
    const diagonal = { ...message, walls: [{ orientation: "diagonal", column: 2, row: 3 }] };
    expect(setWallsMessageSchema.safeParse(diagonal).success).toBe(false);
  });

  it("rejects a wall action without walls", () => {
    const result = setWallsMessageSchema.safeParse({
      campaignId: CAMPAIGN_ID,
      walls: [],
      isPresent: true,
    });
    expect(result.success).toBe(false);
  });

  it("accepts opening a door and rejects an edge that carries a door", () => {
    const message = {
      campaignId: CAMPAIGN_ID,
      edge: { orientation: "horizontal", column: 2, row: 3 },
      isOpen: true,
    };
    expect(setDoorMessageSchema.parse(message)).toEqual(message);
    const withDoor = { ...message, edge: { ...message.edge, door: { isOpen: true } } };
    expect(setDoorMessageSchema.safeParse(withDoor).success).toBe(false);
  });

  it("accepts both fog modes and rejects any other", () => {
    expect(setFogModeMessageSchema.parse({ campaignId: CAMPAIGN_ID, mode: "automatic" })).toEqual({
      campaignId: CAMPAIGN_ID,
      mode: "automatic",
    });
    expect(
      setFogModeMessageSchema.safeParse({ campaignId: CAMPAIGN_ID, mode: "auto" }).success,
    ).toBe(false);
  });

  it("accepts placing a library map by its id only", () => {
    const message = { campaignId: CAMPAIGN_ID, mapId: GOBLIN_ID };
    expect(loadMapMessageSchema.parse(message)).toEqual(message);
    expect(loadMapMessageSchema.safeParse({ ...message, mapId: "ruins" }).success).toBe(false);
  });

  it("rejects a roll that sends a client-computed result", () => {
    const result = rollMessageSchema.safeParse({
      campaignId: CAMPAIGN_ID,
      label: "Attack",
      notation: "1d20+5",
      visibility: "public",
      total: 25,
    });
    expect(result.success).toBe(false);
  });
});

describe("tableAckSchema", () => {
  it("accepts a refusal with a stable code", () => {
    const ack = { ok: false, error: { code: "FORBIDDEN", message: "GM only." } };
    expect(tableAckSchema.parse(ack)).toEqual(ack);
  });

  it("rejects an unknown error code", () => {
    const result = tableAckSchema.safeParse({
      ok: false,
      error: { code: "OOPS", message: "Error" },
    });
    expect(result.success).toBe(false);
  });
});
