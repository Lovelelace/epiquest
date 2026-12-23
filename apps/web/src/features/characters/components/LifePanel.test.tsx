import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test-api";
import { TEST_CHARACTER } from "../test-character";
import { LifePanel } from "./LifePanel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Character life", () => {
  it("sends damage to the server and shows the returned HP", async () => {
    const api = mockApi();
    const onChange = vi.fn();
    render(<LifePanel character={TEST_CHARACTER} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Amount", { selector: "input[min='0']" }), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Damage" }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(api.actions).toEqual([{ type: "damage", amount: 3 }]);
    expect(onChange.mock.calls[0]?.[0].state.currentHitPoints).toBe(5);
    expect(screen.getByRole("status", { name: "Action result" }).textContent).toBe(
      "3 damage applied.",
    );
  });

  it("shows the carried weight and encumbrance computed by the rules engine", () => {
    mockApi();
    render(<LifePanel character={TEST_CHARACTER} onChange={vi.fn()} />);
    expect(screen.getByText("Weight carried: 10 lb of 120 lb (not encumbered).")).toBeDefined();
    expect(screen.getByText(/15 gp, 0 pp \(that is 15 gp in total\)/)).toBeDefined();
  });

  it("announces the server's rejection of an excessive expense", async () => {
    mockApi();
    render(<LifePanel character={TEST_CHARACTER} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Spend" }));
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "Action result" }).textContent).toBe(
        "The purse does not hold enough money.",
      ),
    );
  });

  it("equips an item from the inventory", async () => {
    const api = mockApi();
    render(<LifePanel character={TEST_CHARACTER} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Equip Spellbook" }));
    await waitFor(() =>
      expect(api.actions).toEqual([{ type: "equip-item", slug: "spellbook", isEquipped: true }]),
    );
  });

  it("uses a spell slot, and only gives back a used one", async () => {
    const api = mockApi();
    render(<LifePanel character={TEST_CHARACTER} onChange={vi.fn()} />);
    expect(screen.getByText("Level 1: 2 of 2 left")).toBeDefined();
    expect(screen.getByRole("button", { name: "Get a slot back: Level 1" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(screen.getByRole("button", { name: "Use a slot: Level 1" }));
    await waitFor(() =>
      expect(api.actions).toEqual([{ type: "spell-slot", slot: 1, change: "spend" }]),
    );
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockApi();
    const { container } = render(<LifePanel character={TEST_CHARACTER} onChange={vi.fn()} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
