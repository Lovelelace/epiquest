import { cleanup, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BestiarySearch } from "./components/BestiarySearch";
import { MonsterEntry } from "./components/MonsterEntry";
import { bestiaryApiParams, bestiaryUrl, formatChallenge, parseBestiaryQuery } from "./monsters";

vi.mock("next/form", () => ({
  default: ({ children, ...props }: { children: React.ReactNode }) => (
    <form {...props}>{children}</form>
  ),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const goblin = {
  id: "d715edd7-b5ea-4da5-8542-d4aef700ec95",
  slug: "goblin",
  name: "Goblin",
  size: "small",
  type: "humanoid",
  challengeRating: 0.25,
  armorClass: 15,
  hitPoints: 7,
};

function mockFetch() {
  const fetchMock = vi.fn((input: string) => {
    const url = new URL(input);
    const body =
      url.pathname === "/srd/monsters"
        ? { items: [goblin], page: 1, pageSize: 20, total: 1 }
        : url.pathname === "/srd/monsters/goblin"
          ? {
              ...goblin,
              description: "",
              data: {
                alignment: "neutral evil",
                subtype: "goblinoid",
                xp: 50,
                speed: { walk: "30 ft." },
                hit_points_roll: "2d6",
                hit_dice: "2d6",
                armor_class: [
                  { value: 15, armor: [{ name: "Leather Armor" }, { name: "Shield" }] },
                ],
                strength: 8,
                dexterity: 14,
                constitution: 10,
                intelligence: 10,
                wisdom: 8,
                charisma: 8,
                proficiencies: [{ value: 6, proficiency: { name: "Skill: Stealth" } }],
                senses: { darkvision: "60 ft.", passive_perception: 9 },
                languages: "Common, Goblin",
                proficiency_bonus: 2,
                special_abilities: [
                  { name: "Nimble Escape", desc: "Disengage or Hide as a bonus action." },
                ],
                actions: [{ name: "Scimitar", desc: "Melee Weapon Attack: +4 to hit." }],
              },
            }
          : null;
    return Promise.resolve(
      new Response(JSON.stringify(body ?? { code: "NOT_FOUND", message: "Not found" }), {
        status: body ? 200 : 404,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Bestiary query", () => {
  it("keeps known filters only", () => {
    const query = parseBestiaryQuery({ type: "humanoid", size: "big", maxChallengeRating: "0.25" });
    expect(bestiaryApiParams(query)).toEqual({
      pageSize: 20,
      page: 1,
      type: "humanoid",
      maxChallengeRating: "0.25",
    });
    expect(bestiaryUrl(query, { page: 2 })).toBe(
      "/bestiary?type=humanoid&maxChallengeRating=0.25&page=2",
    );
  });

  it("writes challenge ratings as fractions", () => {
    expect([0.125, 0.25, 0.5, 3].map(formatChallenge)).toEqual(["1/8", "1/4", "1/2", "3"]);
  });
});

describe("Bestiary search", () => {
  it("lists monsters in a table with their main statistics", async () => {
    const fetchMock = mockFetch();
    render(<BestiarySearch query={parseBestiaryQuery({ q: "gob" })} />);
    expect(await screen.findByText("1 monster found.")).toBeDefined();
    const row = screen.getByRole("row", { name: /Goblin/ });
    expect(within(row).getByRole("cell", { name: "1/4" })).toBeDefined();
    expect(within(row).getByRole("link", { name: "Goblin" }).getAttribute("href")).toBe(
      "/bestiary/goblin",
    );
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("q=gob");
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockFetch();
    const { container } = render(<BestiarySearch query={parseBestiaryQuery({})} />);
    await screen.findByText("1 monster found.");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

describe("Monster stat block", () => {
  it("shows defenses, abilities with modifiers, traits and actions", async () => {
    mockFetch();
    render(<MonsterEntry slug="goblin" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Goblin" })).toBeDefined();
    expect(screen.getByText("Small humanoid (goblinoid), neutral evil")).toBeDefined();
    expect(screen.getByText("15 (Leather Armor, Shield)")).toBeDefined();
    expect(screen.getByText("7 (2d6)")).toBeDefined();
    expect(screen.getByText("14 (+2)")).toBeDefined();
    expect(screen.getByText("Stealth +6")).toBeDefined();
    expect(screen.getByText("1/4 (50 XP)")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Actions" })).toBeDefined();
    expect(screen.getByText(/Disengage or Hide/)).toBeDefined();
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockFetch();
    const { container } = render(<MonsterEntry slug="goblin" />);
    await screen.findByRole("heading", { level: 1, name: "Goblin" });
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("says when a monster does not exist", async () => {
    mockFetch();
    render(<MonsterEntry slug="nope" />);
    expect((await screen.findByRole("alert")).textContent).toBe("This monster could not be found.");
  });
});
