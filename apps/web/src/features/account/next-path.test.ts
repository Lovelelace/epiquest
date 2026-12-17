import { describe, expect, it } from "vitest";
import { nextQuery, safeNextPath } from "./next-path";

describe("safeNextPath", () => {
  it("keeps a path of this site", () => {
    expect(safeNextPath("/join/K7QM2XTA")).toBe("/join/K7QM2XTA");
    expect(safeNextPath(["/games/new", "/other"])).toBe("/games/new");
  });

  it("refuses anything that could lead to another site", () => {
    for (const next of ["//evil.example", "https://evil.example", "/\\evil.example", "evil", ""])
      expect(safeNextPath(next)).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
  });

  it("refuses tabs, newlines and spaces that URL parsing would turn into another site", () => {
    for (const next of [
      "/\t/evil.example",
      "/\n/evil.example",
      "/\r\n/evil.example",
      "/ /evil",
      "/\x7f",
    ])
      expect(safeNextPath(next)).toBe("/");
  });

  it("keeps the query and the hash of a path of this site", () => {
    expect(safeNextPath("/games?tab=mine#top")).toBe("/games?tab=mine#top");
  });
});

describe("nextQuery", () => {
  it("carries the path over, encoded", () => {
    expect(nextQuery("/join/K7QM2XTA")).toBe("?next=%2Fjoin%2FK7QM2XTA");
    expect(nextQuery("/")).toBe("");
  });
});
