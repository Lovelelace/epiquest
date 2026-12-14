import { EMPTY_DRAFT_CHOICES } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test-api";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
import { CreationWizard } from "./CreationWizard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const origin = {
  ...EMPTY_DRAFT_CHOICES,
  species: "high-elf",
  class: "wizard",
  background: "acolyte",
};

describe("Creation wizard: ability scores", () => {
  it("shows the remaining point-buy budget", async () => {
    mockApi({ step: "abilities", choices: { ...origin, abilityMethod: "point-buy" } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText("Points left: 27 of 27.")).toBeDefined();
    fireEvent.change(screen.getByLabelText("Strength"), { target: { value: "15" } });
    expect(await screen.findByText("Points left: 18 of 27.")).toBeDefined();
  });

  it("reports an exceeded budget and does not save the assignment", async () => {
    const api = mockApi({ step: "abilities", choices: { ...origin, abilityMethod: "point-buy" } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    for (const label of ["Strength", "Dexterity", "Constitution", "Intelligence"]) {
      fireEvent.change(await screen.findByLabelText(label), { target: { value: "15" } });
    }
    expect(await screen.findByText("Budget exceeded by 9 points.")).toBeDefined();
    expect(api.current().choices.baseAbilityScores).toBeNull();
  });

  it("applies and shows the species bonuses", async () => {
    mockApi({
      step: "abilities",
      choices: {
        ...origin,
        abilityMethod: "standard-array",
        baseAbilityScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
      },
    });
    render(<CreationWizard draftId={DRAFT_ID} />);
    const intelligence = (await screen.findByRole("rowheader", { name: "Intelligence" })).closest(
      "tr",
    );
    await waitFor(() => expect(intelligence?.textContent).toContain("+1"));
    expect(intelligence?.textContent).toContain("16");
    expect(intelligence?.textContent).toContain("+3");
  });

  it("assigns the standard array and saves a complete assignment", async () => {
    const api = mockApi({
      step: "abilities",
      choices: { ...origin, abilityMethod: "standard-array" },
    });
    render(<CreationWizard draftId={DRAFT_ID} />);
    const assignment = {
      Strength: "8",
      Dexterity: "14",
      Constitution: "13",
      Intelligence: "15",
      Wisdom: "12",
      Charisma: "10",
    };
    for (const [label, value] of Object.entries(assignment)) {
      fireEvent.change(await screen.findByLabelText(label), { target: { value } });
    }
    await waitFor(() =>
      expect(api.current().choices.baseAbilityScores).toEqual({
        str: 8,
        dex: 14,
        con: 13,
        int: 15,
        wis: 12,
        cha: 10,
      }),
    );
    expect(await screen.findByText("All values are assigned.")).toBeDefined();
  });

  it("has the server roll the dice then offers the rolled values", async () => {
    const api = mockApi({ step: "abilities", choices: { ...origin, abilityMethod: "rolled" } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Roll the dice" }));
    expect(await screen.findByText("Values to assign: 15, 14, 13, 12, 10, 8.")).toBeDefined();
    expect(api.fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/ability-rolls"),
      expect.anything(),
    );
    expect(screen.queryByRole("button", { name: "Roll the dice" })).toBeNull();
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockApi({ step: "abilities", choices: { ...origin, abilityMethod: "point-buy" } });
    const { container } = render(<CreationWizard draftId={DRAFT_ID} />);
    await screen.findByText("Points left: 27 of 27.");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
