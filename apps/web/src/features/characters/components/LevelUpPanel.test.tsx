import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test-api";
import { TEST_CHARACTER } from "../test-character";
import { LevelUpPanel } from "./LevelUpPanel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const status = () => screen.getByRole("status", { name: "Level up result" });

describe("Level up", () => {
  it("sends the HP method and the subclass, then shows the new level", async () => {
    const api = mockApi();
    const onChange = vi.fn();
    render(<LevelUpPanel character={TEST_CHARACTER} onChange={onChange} />);
    fireEvent.click(await screen.findByRole("radio", { name: /Roll 1d6/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Evocation" }));
    fireEvent.click(screen.getByRole("button", { name: "Advance to level 2" }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(api.levelUps).toEqual([
      {
        hitPointMethod: "roll",
        subclass: "evocation",
        abilityScoreImprovement: [],
        expertise: [],
        cantrips: [],
        spells: ["magic-missile"],
      },
    ]);
    expect(status().textContent).toBe(`${TEST_CHARACTER.name} reaches level 2.`);
  });

  it("announces the rules engine errors returned by the server", async () => {
    mockApi();
    render(<LevelUpPanel character={TEST_CHARACTER} onChange={vi.fn()} />);
    const form = (await screen.findByRole("button", { name: "Advance to level 2" })).closest(
      "form",
    );
    if (!form) throw new Error("expected a form");
    fireEvent.submit(form);
    await waitFor(() => expect(status().textContent).toContain("Choose a subclass."));
  });

  it("states the maximum level at level 5", () => {
    mockApi();
    render(<LevelUpPanel character={{ ...TEST_CHARACTER, level: 5 }} onChange={vi.fn()} />);
    expect(screen.getByText("Level 5 is the highest supported level.")).toBeDefined();
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockApi();
    const { container } = render(<LevelUpPanel character={TEST_CHARACTER} onChange={vi.fn()} />);
    await screen.findByRole("button", { name: "Advance to level 2" });
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
