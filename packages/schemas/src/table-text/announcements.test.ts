import { describe, expect, it } from "vitest";
import { describeChanges } from "./announcements.js";
import { playerView } from "../fixtures/player-view.js";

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
