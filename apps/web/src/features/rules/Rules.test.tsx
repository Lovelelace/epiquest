import { cleanup, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RuleEntry } from "./components/RuleEntry";
import { RulesSearch } from "./components/RulesSearch";
import { apiParams, parseRulesQuery, rulesUrl } from "./search-params";

vi.mock("next/form", () => ({
  default: ({ children, ...props }: { children: React.ReactNode }) => (
    <form {...props}>{children}</form>
  ),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const fireball = {
  id: "fc74272e-51bf-4e38-ac7d-fbb54a374188",
  slug: "fireball",
  name: "Fireball",
  level: 3,
  school: "evocation",
  isRitual: false,
  requiresConcentration: false,
};

function mockFetch() {
  const fetchMock = vi.fn((input: string) => {
    const url = new URL(input);
    const body =
      url.pathname === "/srd/spells"
        ? { items: [fireball], page: 1, pageSize: 20, total: 1 }
        : url.pathname === "/srd/spells/fireball"
          ? {
              ...fireball,
              description: "A bright streak.",
              data: {
                desc: ["A bright streak flashes.", "The fire spreads around corners."],
                higher_level: ["1d6 more per slot level above 3rd."],
                casting_time: "1 action",
                range: "150 feet",
                components: ["V", "S", "M"],
                material: "A tiny ball of bat guano and sulfur.",
                duration: "Instantaneous",
                classes: [{ name: "Sorcerer" }, { name: "Wizard" }],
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

describe("Rules query", () => {
  it("ignores unknown values and keeps the filters of the searched type", () => {
    const query = parseRulesQuery({
      type: "spells",
      level: "3",
      school: "nope",
      kind: "equipment",
    });
    expect(query).toMatchObject({ type: "spells", level: "3", school: "", page: 1 });
    expect(apiParams(query)).toEqual({ pageSize: 20, page: 1, level: "3" });
    expect(parseRulesQuery({ type: "monsters" }).type).toBe("spells");
  });

  it("builds page links without empty values", () => {
    const query = parseRulesQuery({ type: "items", q: "sword" });
    expect(rulesUrl(query, { page: 2 })).toBe("/rules?type=items&q=sword&page=2");
  });
});

describe("Rules search", () => {
  it("lists the results with their level and school, and says how many", async () => {
    const fetchMock = mockFetch();
    render(<RulesSearch query={parseRulesQuery({ q: "fire", level: "3" })} />);
    expect(await screen.findByText("1 spell found.")).toBeDefined();
    const link = screen.getByRole("link", { name: "Fireball" });
    expect(link.getAttribute("href")).toBe("/rules/spells/fireball");
    expect(screen.getByText("Level 3 · Evocation")).toBeDefined();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("q=fire");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("level=3");
  });

  it("labels every search field", async () => {
    mockFetch();
    render(<RulesSearch query={parseRulesQuery({})} />);
    const form = within(screen.getByRole("search", { name: "Rules" }));
    expect(form.getByLabelText("Look up")).toBeDefined();
    expect(form.getByLabelText("Search by name or text")).toBeDefined();
    expect(form.getByLabelText("School")).toBeDefined();
    await screen.findByText("1 spell found.");
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockFetch();
    const { container } = render(<RulesSearch query={parseRulesQuery({})} />);
    await screen.findByText("1 spell found.");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

describe("Rules entry", () => {
  it("shows a spell's facts, text and higher-level effect", async () => {
    mockFetch();
    render(<RuleEntry type="spells" slug="fireball" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Fireball" })).toBeDefined();
    expect(screen.getByText("150 feet")).toBeDefined();
    expect(screen.getByText("V, S, M (A tiny ball of bat guano and sulfur.)")).toBeDefined();
    expect(screen.getByText("Sorcerer, Wizard")).toBeDefined();
    expect(screen.getByText("The fire spreads around corners.")).toBeDefined();
    expect(screen.getByRole("heading", { name: "At higher levels" })).toBeDefined();
  });

  it("says when an entry does not exist", async () => {
    mockFetch();
    render(<RuleEntry type="spells" slug="nope" />);
    expect((await screen.findByRole("alert")).textContent).toBe("This spell could not be found.");
  });
});
