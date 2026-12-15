import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMBAT_STORAGE_KEY, CombatTracker } from "./components/CombatTracker";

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
  const rolls: { expression: string; label: string }[] = [];
  let total = 20;
  const fetchMock = vi.fn((input: string, init?: RequestInit) => {
    const url = new URL(input);
    let body: unknown = null;
    let status = 200;
    if (url.pathname === "/srd/monsters")
      body = { items: [goblin], page: 1, pageSize: 8, total: 1 };
    if (url.pathname === "/srd/monsters/goblin")
      body = { ...goblin, description: "", data: { dexterity: 14 } };
    if (url.pathname === "/dice/rolls" && init?.method === "POST") {
      const request = JSON.parse(String(init.body)) as { expression: string; label: string };
      rolls.push(request);
      total -= 1;
      status = 201;
      body = {
        id: crypto.randomUUID(),
        expression: request.expression,
        label: request.label,
        total,
        groups: [],
        detail: `${request.expression} = ${total}`,
        rolledAt: "2026-12-15T10:00:00.000Z",
      };
    }
    return Promise.resolve(
      new Response(JSON.stringify(body ?? { code: "NOT_FOUND", message: "Not found" }), {
        status: body ? status : 404,
        headers: { "Content-Type": "application/json" },
      }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return { rolls };
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function addCharacter(name: string, hp: string) {
  const form = within(screen.getByRole("form", { name: "A character" }));
  fireEvent.change(form.getByLabelText("Name"), { target: { value: name } });
  fireEvent.change(form.getByLabelText("Hit points"), { target: { value: hp } });
  fireEvent.change(form.getByLabelText("Initiative bonus"), { target: { value: "3" } });
  fireEvent.click(form.getByRole("button", { name: "Add the character" }));
  await screen.findByRole("heading", { level: 3, name: name });
}

async function addGoblins(count: string) {
  fireEvent.change(screen.getByLabelText("Monster name"), { target: { value: "gob" } });
  fireEvent.click(screen.getByRole("button", { name: "Find" }));
  fireEvent.change(await screen.findByLabelText("How many Goblin"), { target: { value: count } });
  fireEvent.click(screen.getByRole("button", { name: `Add ${count} Goblin` }));
}

describe("Combat tracker", () => {
  it("adds characters and numbered monsters with their hit points", async () => {
    mockFetch();
    render(<CombatTracker />);
    await addCharacter("Aria", "12");
    await addGoblins("2");
    expect(await screen.findByRole("heading", { level: 3, name: "Goblin 2" })).toBeDefined();
    const goblin1 = screen.getByRole("article", { name: "Goblin 1" });
    expect(within(goblin1).getByText("7 / 7")).toBeDefined();
    expect(within(goblin1).getByText("Monster · AC 15")).toBeDefined();
  });

  it("does not start until everyone has an initiative, then rolls it on the server", async () => {
    const { rolls } = mockFetch();
    render(<CombatTracker />);
    await addCharacter("Aria", "12");
    await addGoblins("1");
    await screen.findByRole("heading", { level: 3, name: "Goblin 1" });
    const start = screen.getByRole("button", { name: "Start the combat" });
    expect(start.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/Waiting for initiative: Aria, Goblin 1/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Roll initiative (2)" }));
    await waitFor(() => expect(start.hasAttribute("disabled")).toBe(false));
    expect(rolls).toEqual([
      { expression: "1d20 + 3", label: "Initiative: Aria" },
      { expression: "1d20 + 2", label: "Initiative: Goblin 1" },
    ]);
    fireEvent.click(start);
    expect(await screen.findByRole("heading", { name: "Round 1: Aria's turn" })).toBeDefined();
    expect(screen.getByRole("article", { name: "Aria, current turn" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Next turn" }));
    expect(await screen.findByRole("heading", { name: "Round 1: Goblin 1's turn" })).toBeDefined();
    expect(screen.getByText("Round 1: Goblin 1's turn.").getAttribute("role")).toBe("status");
  });

  it("applies damage and logs it", async () => {
    mockFetch();
    render(<CombatTracker />);
    await addCharacter("Aria", "12");
    const card = within(screen.getByRole("article", { name: "Aria" }));
    fireEvent.change(card.getByLabelText("Amount"), { target: { value: "5" } });
    fireEvent.click(card.getByRole("button", { name: "Damage Aria" }));
    expect(await card.findByText("7 / 12")).toBeDefined();
    expect(screen.getByText("Aria takes 5 damage (7/12 HP)")).toBeDefined();
  });

  it("keeps the fight in the browser between visits", async () => {
    mockFetch();
    const { unmount } = render(<CombatTracker />);
    await addCharacter("Aria", "12");
    await waitFor(() => expect(window.localStorage.getItem(COMBAT_STORAGE_KEY)).toContain("Aria"));
    unmount();
    render(<CombatTracker />);
    expect(await screen.findByRole("heading", { level: 3, name: "Aria" })).toBeDefined();
  });

  it("adds the monster given in the address", async () => {
    mockFetch();
    render(<CombatTracker addMonster="goblin" />);
    expect(await screen.findByRole("heading", { level: 3, name: "Goblin 1" })).toBeDefined();
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockFetch();
    const { container } = render(<CombatTracker />);
    await addCharacter("Aria", "12");
    await addGoblins("1");
    await screen.findByRole("heading", { level: 3, name: "Goblin 1" });
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
