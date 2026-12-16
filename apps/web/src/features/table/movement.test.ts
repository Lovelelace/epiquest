import { describe, expect, it } from "vitest";
import {
  describeDistance,
  metresToFeet,
  myTokenAt,
  reachableFrom,
  walkPermission,
} from "./movement";
import { playerView } from "./test-fixtures";

const lyra = { ...playerView.tokens[0]!, isMine: true, movement: { speed: 30, left: 10 } };
const view = {
  ...playerView,
  tokens: [lyra, ...playerView.tokens.slice(1)],
  playersMoveTokens: true,
};

describe("describeDistance and metresToFeet", () => {
  it("speaks in metres, with the feet of the rules", () => {
    expect(describeDistance(30)).toBe("9 m (30 ft)");
    expect(describeDistance(25)).toBe("7.5 m (25 ft)");
  });

  it("turns metres into whole cells of 5 ft", () => {
    expect(metresToFeet(9)).toBe(30);
    expect(metresToFeet(10)).toBe(30);
    expect(metresToFeet(1.5)).toBe(5);
  });
});

describe("walkPermission", () => {
  it("lets the owner walk a token with movement left", () => {
    expect(walkPermission(view, lyra)).toEqual({ ok: true });
  });

  it("says why not: someone else's token, the game's setting, the turn, no movement", () => {
    expect(walkPermission(view, view.tokens[1]!)).toMatchObject({ ok: false });
    expect(walkPermission({ ...view, playersMoveTokens: false }, lyra)).toMatchObject({
      reason: "In this game, only the GM moves the tokens.",
    });
    const otherTurn = {
      ...view,
      combat: {
        round: 1,
        currentTokenId: view.tokens[1]!.id,
        combatants: [
          { tokenId: lyra.id, initiative: 10 },
          { tokenId: view.tokens[1]!.id, initiative: 15 },
        ],
      },
    };
    expect(walkPermission(otherTurn, lyra)).toMatchObject({
      reason: "Wait for Lyra's turn to move it.",
    });
    expect(walkPermission(view, { ...lyra, movement: { speed: 30, left: 0 } })).toMatchObject({
      reason: "Lyra has no movement left.",
    });
  });
});

describe("reachableFrom and myTokenAt", () => {
  it("lists the cells within the movement left, without the token's own", () => {
    const cells = reachableFrom(view, lyra);
    expect(cells.has(`${lyra.position.column}:${lyra.position.row}`)).toBe(false);
    expect(Math.max(...cells.values())).toBe(2);
  });

  it("finds the viewer's token on a cell", () => {
    expect(myTokenAt(view, lyra.position)?.id).toBe(lyra.id);
    expect(myTokenAt(view, view.tokens[1]!.position)).toBeUndefined();
  });
});
