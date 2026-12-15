import { describe, expect, it } from "vitest";
import {
  ACCOUNT_ENTRIES,
  isCurrentSection,
  isTablePage,
  MENU_ENTRIES,
  menuEntry,
} from "./menu-entries";

describe("Main menu entries", () => {
  it("have unique URLs", () => {
    const hrefs = [...MENU_ENTRIES, ...ACCOUNT_ENTRIES].map((entry) => entry.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("link to an issue when the feature is not built yet", () => {
    const comingSoon = [...MENU_ENTRIES, ...ACCOUNT_ENTRIES].filter((entry) => !entry.isAvailable);
    expect(comingSoon.length).toBeGreaterThan(0);
    for (const entry of comingSoon) expect(entry.issue).toBeTypeOf("number");
  });

  it("can be found by their URL", () => {
    expect(menuEntry("/bestiary").label).toBe("Bestiary");
    expect(() => menuEntry("/unknown")).toThrow();
  });
});

describe("isCurrentSection", () => {
  it("matches the page and its sub-pages, not a word prefix", () => {
    expect(isCurrentSection("/characters", "/characters")).toBe(true);
    expect(isCurrentSection("/characters", "/characters/new")).toBe(true);
    expect(isCurrentSection("/dice", "/dicebox")).toBe(false);
  });

  it("recognizes the game tables, and only them", () => {
    expect(isTablePage("/campaigns/demo/gm")).toBe(true);
    expect(isTablePage("/campaigns/demo/players")).toBe(true);
    expect(isTablePage("/campaigns/demo")).toBe(false);
    expect(isTablePage("/games")).toBe(false);
    expect(isTablePage("/campaigns/demo/gm/extra")).toBe(false);
  });
});
