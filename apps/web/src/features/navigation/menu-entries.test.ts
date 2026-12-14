import { describe, expect, it } from "vitest";
import { ACCOUNT_ENTRIES, isCurrentSection, MENU_ENTRIES, menuEntry } from "./menu-entries";

describe("Entrées du menu principal", () => {
  it("ont des adresses uniques", () => {
    const hrefs = [...MENU_ENTRIES, ...ACCOUNT_ENTRIES].map((entry) => entry.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("renvoient vers une issue quand la feature n'est pas encore faite", () => {
    const comingSoon = [...MENU_ENTRIES, ...ACCOUNT_ENTRIES].filter((entry) => !entry.isAvailable);
    expect(comingSoon.length).toBeGreaterThan(0);
    for (const entry of comingSoon) expect(entry.issue).toBeTypeOf("number");
  });

  it("retrouvent une entrée par son adresse", () => {
    expect(menuEntry("/bestiaire").label).toBe("Bestiaire");
    expect(() => menuEntry("/inconnue")).toThrow();
  });
});

describe("isCurrentSection", () => {
  it("reconnaît la page et ses sous-pages, pas un préfixe de mot", () => {
    expect(isCurrentSection("/personnages", "/personnages")).toBe(true);
    expect(isCurrentSection("/personnages", "/personnages/nouveau")).toBe(true);
    expect(isCurrentSection("/des", "/dessin")).toBe(false);
  });
});
