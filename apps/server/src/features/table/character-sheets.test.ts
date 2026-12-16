import type { TableState, TableToken } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { hitPointChanges } from "./character-sheets.js";
import { createDemoTableState } from "./demo-table.js";

const demo = createDemoTableState();
const SHEET = "c0c0c0c0-0000-4000-8000-000000000001";
const lyra: TableToken = {
  ...demo.tokens.find((token) => token.name === "Lyra")!,
  characterId: SHEET,
};
const goblin = demo.tokens.find((token) => token.name === "Goblin Scout")!;

const withTokens = (...tokens: TableToken[]): TableState => ({ ...demo, tokens });
const hurt = (token: TableToken, current: number): TableToken => ({
  ...token,
  hitPoints: { ...token.hitPoints!, current },
});

describe("hitPointChanges", () => {
  it("turns the hit points a character token lost or regained into damage or healing", () => {
    expect(hitPointChanges(withTokens(lyra), withTokens(hurt(lyra, 4)))).toEqual([
      { characterId: SHEET, change: { type: "damage", amount: lyra.hitPoints!.current - 4 } },
    ]);
    expect(hitPointChanges(withTokens(hurt(lyra, 4)), withTokens(hurt(lyra, 6)))).toEqual([
      { characterId: SHEET, change: { type: "heal", amount: 2 } },
    ]);
  });

  it("ignores creatures, unchanged tokens and tokens joining or leaving the map", () => {
    expect(hitPointChanges(withTokens(goblin), withTokens(hurt(goblin, 1)))).toEqual([]);
    expect(hitPointChanges(withTokens(lyra), withTokens(lyra))).toEqual([]);
    expect(hitPointChanges(withTokens(), withTokens(hurt(lyra, 1)))).toEqual([]);
    expect(hitPointChanges(withTokens(lyra), withTokens())).toEqual([]);
  });
});
