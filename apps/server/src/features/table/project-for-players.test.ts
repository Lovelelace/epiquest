import { wallKey } from "@epiquest/rules";
import { playerTableViewSchema, tableStateSchema, type TableState } from "@epiquest/schemas";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import { healthStatusOf, projectForPlayers } from "./project-for-players.js";

const state: TableState = tableStateSchema.parse(
  JSON.parse(readFileSync(new URL("./fixtures/table-with-secrets.json", import.meta.url), "utf8")),
);

/** What actually goes over the network: the serialized JSON of the player view. */
const sentJson = JSON.stringify(projectForPlayers(state));

const tokenIdsSent = (): string[] => projectForPlayers(state).tokens.map((token) => token.id);

describe("projectForPlayers", () => {
  it("produces a view that matches the strict player schema", () => {
    expect(playerTableViewSchema.safeParse(projectForPlayers(state)).success).toBe(true);
  });

  it("does not send a token marked as hidden, nor its name", () => {
    expect(tokenIdsSent()).not.toContain("b2b2b2b2-0000-4000-8000-000000000002");
    expect(sentJson).not.toContain("b2b2b2b2-0000-4000-8000-000000000002");
    expect(sentJson).not.toContain("Ambushing Goblin Boss");
  });

  it("does not send a creature placed on an unrevealed cell", () => {
    expect(sentJson).not.toContain("b2b2b2b2-0000-4000-8000-000000000003");
    expect(sentJson).not.toContain("Wolf in the Mist");
  });

  it("keeps a player character on an unrevealed cell visible", () => {
    expect(tokenIdsSent()).toContain("a1a1a1a1-0000-4000-8000-000000000002");
  });

  it("sends the walls that border at least one revealed cell", () => {
    expect(projectForPlayers(state).map.walls).toEqual([
      { orientation: "vertical", column: 3, row: 0 },
      { orientation: "horizontal", column: 1, row: 3 },
    ]);
  });

  it("does not send walls entirely in the fog: the layout does not leak", () => {
    const sent = projectForPlayers(state).map.walls;
    expect(sent).not.toContainEqual({ orientation: "vertical", column: 7, row: 6 });
    expect(sent).not.toContainEqual({ orientation: "horizontal", column: 8, row: 5 });
  });

  it("sends a seen door and whether it is open, but not a door in the fog", () => {
    const seen = { orientation: "vertical", column: 3, row: 0, door: { isOpen: true } } as const;
    const hidden = { orientation: "vertical", column: 7, row: 6, door: { isOpen: false } } as const;
    const walls = state.map.walls.map((wall) =>
      wallKey(wall) === wallKey(seen) ? seen : wallKey(wall) === wallKey(hidden) ? hidden : wall,
    );
    const sent = projectForPlayers({ ...state, map: { ...state.map, walls } }).map.walls;
    expect(sent).toContainEqual(seen);
    expect(sent.filter((wall) => wall.door !== undefined)).toEqual([seen]);
  });

  it("sends a version of the masked background, never the GM's image id", () => {
    const imageId = "8b3e3d9a-5e3c-4f77-9b2a-3c4d5e6f7081";
    const withImage = { ...state, map: { ...state.map, backgroundImageId: imageId } };
    const view = projectForPlayers(withImage);
    expect(view.map.background?.version).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(view)).not.toContain(imageId);
    expect(projectForPlayers(state).map.background).toBeNull();
  });

  it("changes the background version when the revealed cells change", () => {
    const imageId = "8b3e3d9a-5e3c-4f77-9b2a-3c4d5e6f7081";
    const withImage = { ...state, map: { ...state.map, backgroundImageId: imageId } };
    const more = { ...withImage, revealedCells: [...state.revealedCells, { column: 9, row: 7 }] };
    expect(projectForPlayers(more).map.background).not.toEqual(
      projectForPlayers(withImage).map.background,
    );
  });

  it("sends no GM notes", () => {
    expect(sentJson).not.toContain("gmNotes");
    expect(sentJson).not.toContain("SECRET-NOTE");
  });

  it("sends no secret GM roll", () => {
    expect(sentJson).not.toContain("d4d4d4d4-0000-4000-8000-000000000002");
    expect(sentJson).not.toContain("SECRET-ROLL");
    expect(sentJson).not.toContain('"visibility"');
  });

  it("sends public rolls", () => {
    expect(projectForPlayers(state).rolls.map((roll) => roll.label)).toEqual(["Lyra's Attack"]);
  });

  it("replaces a creature's exact HP with an approximate status", () => {
    const goblin = projectForPlayers(state).tokens.find((token) => token.name === "Goblin Scout");
    expect(goblin?.health).toEqual({ type: "approximate", status: "bloodied" });
    expect(JSON.stringify(goblin)).not.toMatch(/"current"|"maximum"/);
  });

  it("keeps a player character's exact HP", () => {
    const lyra = projectForPlayers(state).tokens.find((token) => token.name === "Lyra");
    expect(lyra?.health).toEqual({ type: "exact", current: 9, maximum: 12 });
  });

  it("does not make up health for an object without HP", () => {
    const chest = projectForPlayers(state).tokens.find((token) => token.name === "Trapped Chest");
    expect(chest?.health).toBeNull();
  });

  it("shares no object with the GM state", () => {
    const view = projectForPlayers(state);
    view.tokens[0]!.position.column = 9;
    view.revealedCells[0]!.row = 7;
    expect(state.tokens[0]?.position.column).toBe(1);
    expect(state.revealedCells[0]?.row).toBe(0);
  });

  it("copies the revision so clients ignore an older state", () => {
    expect(projectForPlayers(state).revision).toBe(12);
  });
});

describe("healthStatusOf", () => {
  it.each([
    [{ current: 7, maximum: 7 }, "unharmed"],
    [{ current: 6, maximum: 7 }, "wounded"],
    [{ current: 4, maximum: 7 }, "wounded"],
    [{ current: 3, maximum: 7 }, "bloodied"],
    [{ current: 5, maximum: 10 }, "bloodied"],
    [{ current: 1, maximum: 10 }, "bloodied"],
    [{ current: 0, maximum: 10 }, "down"],
  ] as const)("classifies %o as %s", (hitPoints, expected) => {
    expect(healthStatusOf(hitPoints)).toBe(expected);
  });
});

describe("projectForPlayers: combat", () => {
  it("only shows combatants players can see, and hides whose turn it is while one of them acts", () => {
    const demo = createDemoTableState();
    const boss = demo.tokens.find((token) => token.name === "Goblin Boss")!;
    const lyra = demo.tokens.find((token) => token.name === "Lyra")!;
    const state = {
      ...demo,
      combat: {
        round: 1,
        currentTokenId: boss.id,
        combatants: [
          { tokenId: boss.id, initiative: 18 },
          { tokenId: lyra.id, initiative: 11 },
        ],
      },
    };
    const view = projectForPlayers(state);
    expect(view.combat).toEqual({
      round: 1,
      currentTokenId: null,
      combatants: [{ tokenId: lyra.id, initiative: 11 }],
    });
    expect(JSON.stringify(view)).not.toContain(boss.id);
    expect(playerTableViewSchema.parse(view)).toEqual(view);
  });
});
