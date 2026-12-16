import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENCOUNTERS_STORAGE_KEY } from "../encounters";
import { EncounterBuilder } from "./EncounterBuilder";

const ogre = {
  id: "aaaaaaaa-0000-4000-8000-000000000002",
  slug: "ogre",
  name: "Ogre",
  size: "large" as const,
  type: "giant",
  challengeRating: 2,
  armorClass: 11,
  hitPoints: 59,
};

vi.mock("@/shared/lib/srd", () => ({
  searchSrd: vi.fn(() => Promise.resolve({ items: [ogre], page: 1, pageSize: 10, total: 1 })),
  getSrdEntry: vi.fn(() => Promise.resolve({ ...ogre, description: "", data: { xp: 450 } })),
}));

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

async function buildOgreEncounter() {
  const view = render(<EncounterBuilder />);
  fireEvent.click(await screen.findByRole("button", { name: "New encounter" }));
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  const add = await screen.findByRole("button", { name: "Add Ogre" });
  fireEvent.click(add);
  await screen.findByText("Ogre added to Encounter 1.");
  return view;
}

describe("EncounterBuilder", () => {
  it("rates the encounter against the party's XP budget, and keeps it in this browser", async () => {
    await buildOgreEncounter();
    // 4 characters of level 1: budgets 200, 300, 400. One ogre is 450 XP.
    expect(screen.getByText("Above high")).toBeDefined();
    expect(screen.getByText(/characters are likely to die/)).toBeDefined();

    fireEvent.change(screen.getByLabelText("Their level"), { target: { value: "3" } });
    // Level 3: budgets 600, 900, 1600.
    expect(screen.getByText("Low")).toBeDefined();

    const saved = JSON.parse(window.localStorage.getItem(ENCOUNTERS_STORAGE_KEY) ?? "[]");
    expect(saved[0]).toMatchObject({
      name: "Encounter 1",
      party: { size: 4, level: 3 },
      monsters: [{ slug: "ogre", count: 1, xp: 450 }],
    });
  });

  it("changes how many creatures, and removes a monster set to 0", async () => {
    await buildOgreEncounter();
    const count = screen.getByLabelText("How many Ogre (0 removes it)");
    fireEvent.change(count, { target: { value: "2" } });
    expect(screen.getByText("Monsters (2 / 20)")).toBeDefined();
    fireEvent.change(count, { target: { value: "0" } });
    expect(screen.getByText("Search the bestiary below and add monsters.")).toBeDefined();
  });

  it("has no accessibility violations", async () => {
    const { container } = await buildOgreEncounter();
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
