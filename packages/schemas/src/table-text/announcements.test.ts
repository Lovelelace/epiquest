import { describe, expect, it } from "vitest";
import type { PlayerTableView } from "../index.js";
import { describeChanges } from "./announcements.js";

const playerView: PlayerTableView = {
  campaignId: "5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c",
  revision: 3,
  map: {
    name: "Ruined Clearing",
    columns: 4,
    rows: 3,
    walls: [{ orientation: "vertical", column: 1, row: 0 }],
    background: null,
  },
  tokens: [
    {
      id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e1",
      name: "Lyra",
      kind: "character",
      position: { column: 0, row: 0 },
      health: { type: "exact", current: 9, maximum: 12 },
      conditions: [],
      isMine: false,
      movement: null,
    },
    {
      id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e3",
      name: "Goblin Scout",
      kind: "creature",
      position: { column: 1, row: 1 },
      health: { type: "approximate", status: "bloodied" },
      conditions: [],
      isMine: false,
      movement: null,
    },
  ],
  revealedCells: [
    { column: 0, row: 0 },
    { column: 1, row: 0 },
    { column: 0, row: 1 },
    { column: 1, row: 1 },
  ],
  rolls: [
    {
      id: "d4d4d4d4-0000-4000-8000-000000000001",
      label: "Lyra's attack",
      expression: "1d20 + 5",
      total: 19,
      groups: [
        {
          count: 1,
          sides: 20,
          rolls: [14],
          rerolledFrom: [null],
          kept: [true],
          subtotal: 14,
          span: { start: 0, end: 4 },
        },
      ],
      detail: "1d20 [14] + 5 = 19",
      author: { id: "demo-player-1", name: "Player 1" },
      rolledAt: "2026-11-24T12:00:00.000Z",
    },
  ],
  combat: null,
  chat: [],
  templates: [],
  handouts: [],
  playersMoveTokens: false,
};

describe("describeChanges", () => {
  it("announces that the table has loaded", () => {
    expect(describeChanges(null, playerView)).toEqual([
      'Table "Ruined Clearing" loaded: 2 visible tokens.',
    ]);
  });

  it("announces a move with a 1-based position", () => {
    const next = {
      ...playerView,
      tokens: playerView.tokens.map((token) =>
        token.name === "Lyra" ? { ...token, position: { column: 2, row: 0 } } : token,
      ),
    };
    expect(describeChanges(playerView, next)).toEqual(["Lyra moves to column 3, row 1."]);
  });

  it("announces a token appearing and disappearing", () => {
    const wolf = {
      id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e5",
      name: "Wolf",
      kind: "creature" as const,
      position: { column: 1, row: 0 },
      health: { type: "approximate" as const, status: "unharmed" as const },
      conditions: [],
      isMine: false,
      movement: null,
    };
    const next = { ...playerView, tokens: [playerView.tokens[0]!, wolf] };
    expect(describeChanges(playerView, next)).toEqual([
      "Wolf appears at column 2, row 1.",
      "Goblin Scout is no longer visible.",
    ]);
  });

  it("announces a new public roll", () => {
    const roll = { ...playerView.rolls[0]!, id: "d4d4d4d4-0000-4000-8000-000000000009", total: 7 };
    const next = { ...playerView, rolls: [...playerView.rolls, roll] };
    expect(describeChanges(playerView, next)).toEqual([
      'Player 1: roll "Lyra\'s attack" (1d20 + 5): 7.',
    ]);
  });

  it("announces a change in health status", () => {
    const next = {
      ...playerView,
      tokens: playerView.tokens.map((token) =>
        token.kind === "creature"
          ? { ...token, health: { type: "approximate" as const, status: "down" as const } }
          : token,
      ),
    };
    expect(describeChanges(playerView, next)).toEqual(["Goblin Scout: Down."]);
  });

  it("announces revealed cells", () => {
    const next = {
      ...playerView,
      revealedCells: [...playerView.revealedCells, { column: 2, row: 0 }],
    };
    expect(describeChanges(playerView, next)).toEqual(["1 cells revealed."]);
  });

  it("announces a condition starting and ending", () => {
    const [lyra] = playerView.tokens;
    const prone = { ...playerView, tokens: [{ ...lyra!, conditions: ["prone" as const] }] };
    const lyraOnly = { ...playerView, tokens: [lyra!] };
    expect(describeChanges(lyraOnly, prone)).toEqual(["Lyra is prone."]);
    expect(describeChanges(prone, lyraOnly)).toEqual(["Lyra is no longer prone."]);
  });
});
