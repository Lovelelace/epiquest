import { describe, expect, it } from "vitest";
import { mapLibrary, mapPaths, tableBackgroundUrl } from "./maps";

const DEMO = "5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c";
const GAME = "0b7e2a3c-1d4f-4a5b-8c6d-7e8f9a0b1c2d";

describe("map addresses", () => {
  it("name the demo user at the demo campaign only", () => {
    expect(mapPaths.library(DEMO, "demo-gm")).toBe(`/campaigns/${DEMO}/maps?user=demo-gm`);
    expect(mapPaths.editor(GAME, "m1")).toBe(`/campaigns/${GAME}/maps/m1`);
    expect(mapLibrary(GAME, undefined).imageUrl("i1")).toMatch(
      new RegExp(`/campaigns/${GAME}/map-images/i1$`),
    );
  });

  it("put the version of the masked picture in the address", () => {
    expect(tableBackgroundUrl(GAME, undefined, "abc")).toMatch(/table\/background\?version=abc$/);
    expect(tableBackgroundUrl(DEMO, "demo-player-1", "abc")).toMatch(
      /\?version=abc&user=demo-player-1$/,
    );
  });
});
