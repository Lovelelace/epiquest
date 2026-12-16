import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { gmState } from "../test-fixtures";
import { GmBestiaryPanel } from "./GmBestiaryPanel";

const wolf = {
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  slug: "wolf",
  name: "Wolf",
  size: "medium" as const,
  type: "beast",
  challengeRating: 0.25,
  armorClass: 13,
  hitPoints: 11,
};

vi.mock("@/shared/lib/srd", () => ({
  searchSrd: vi.fn(() => Promise.resolve({ items: [wolf], page: 1, pageSize: 10, total: 1 })),
  getSrdEntry: vi.fn(() => Promise.resolve({ ...wolf, description: "", data: { dexterity: 15 } })),
}));

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

const NEW_IDS = ["bbbbbbbb-0000-4000-8000-000000000001", "bbbbbbbb-0000-4000-8000-000000000002"];

function renderPanel() {
  const send = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>((event) =>
    Promise.resolve(
      event === TABLE_EVENTS.addTokens ? { ok: true, tokenIds: NEW_IDS } : { ok: true },
    ),
  );
  const view = render(
    <GmBestiaryPanel
      state={gmState}
      send={send}
      placeAt={{ column: 0, row: 0 }}
      onPlaceAtChange={() => undefined}
    />,
  );
  return { send, ...view };
}

describe("GmBestiaryPanel", () => {
  it("finds a monster and places numbered, hidden tokens of it that join the combat", async () => {
    const { send } = renderPanel();
    fireEvent.change(screen.getByLabelText("Monster name"), { target: { value: "wolf" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.click(await screen.findByRole("button", { name: "Choose Wolf" }));
    fireEvent.change(screen.getByLabelText("How many"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Place on the map" }));

    expect(
      await screen.findByText(
        "Wolf 1, Wolf 2 placed from column 2, row 1, hidden from players. They join the combat.",
      ),
    ).toBeDefined();
    const [, payload] = send.mock.calls[0]!;
    const { tokens } = payload as { tokens: Record<string, unknown>[] };
    // Lyra stands on the first cell: the wolves take the free cells next to it.
    expect(tokens.map((token) => token.position)).toEqual([
      { column: 1, row: 0 },
      { column: 0, row: 1 },
    ]);
    expect(tokens[0]).toMatchObject({
      name: "Wolf 1",
      kind: "creature",
      isVisibleToPlayers: false,
      hitPoints: { current: 11, maximum: 11 },
      monster: "wolf",
      initiativeBonus: 2,
    });
    expect(send).toHaveBeenLastCalledWith(TABLE_EVENTS.combat, {
      campaignId: gmState.campaignId,
      action: { type: "add", tokenIds: NEW_IDS },
    });
  });

  it("places a prepared encounter in one click", async () => {
    window.localStorage.setItem(
      "epiquest.encounters.v1",
      JSON.stringify([
        {
          id: "e1",
          name: "Wolf pack",
          party: { size: 4, level: 1 },
          monsters: [{ slug: "wolf", name: "Wolf", challengeRating: 0.25, xp: 50, count: 2 }],
        },
      ]),
    );
    const { send } = renderPanel();
    expect(await screen.findByRole("option", { name: "Wolf pack (2 Wolf)" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Place the encounter" }));
    expect(await screen.findByText(/^Wolf 1, Wolf 2 placed from/)).toBeDefined();
    const [, payload] = send.mock.calls[0]!;
    expect((payload as { tokens: unknown[] }).tokens).toHaveLength(2);
  });

  it("has no accessibility violations", async () => {
    const { container } = renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await screen.findByRole("button", { name: "Choose Wolf" });
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
