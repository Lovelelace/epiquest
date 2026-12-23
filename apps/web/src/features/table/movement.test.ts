import { describe, expect, it } from "vitest";
import { metresToFeet, myTokenAt } from "./movement";
import { playerView } from "./test-fixtures";

describe("metresToFeet", () => {
  it("turns metres into whole cells of 5 ft", () => {
    expect(metresToFeet(9)).toBe(30);
    expect(metresToFeet(10)).toBe(30);
    expect(metresToFeet(1.5)).toBe(5);
  });
});

describe("myTokenAt", () => {
  it("finds the viewer's token on a cell", () => {
    const lyra = { ...playerView.tokens[0]!, isMine: true };
    const view = { ...playerView, tokens: [lyra, ...playerView.tokens.slice(1)] };
    expect(myTokenAt(view, lyra.position)?.id).toBe(lyra.id);
    expect(myTokenAt(view, view.tokens[1]!.position)).toBeUndefined();
  });
});
