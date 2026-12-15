import { EMPTY_DRAFT_CHOICES } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test-api";
import { CreationWizard } from "./CreationWizard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const wizardOrigin = {
  ...EMPTY_DRAFT_CHOICES,
  species: "high-elf",
  class: "wizard",
  background: "acolyte",
};
const withScores = {
  ...wizardOrigin,
  abilityMethod: "standard-array" as const,
  baseAbilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
};

describe("Creation wizard: guidance", () => {
  it("explains why each step matters, with tips for new players", async () => {
    mockApi();
    render(<CreationWizard draftId={DRAFT_ID} />);
    const guide = await screen.findByRole("group", { name: "Why this step matters" });
    expect(within(guide).getByText(/any species can play any class/)).toBeDefined();
    expect(within(guide).getByText("Tips for new players")).toBeDefined();
  });

  it("describes the chosen class and how hard it is to play", async () => {
    mockApi({ step: "class", choices: wizardOrigin });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText(/A scholar with the largest spell list/)).toBeDefined();
    expect(screen.getByText("For players who know the rules.")).toBeDefined();
  });

  it("explains and applies the suggested scores for the class", async () => {
    const api = mockApi({ step: "abilities", choices: wizardOrigin });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText(/Intelligence powers your spells/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Use the suggested scores" }));
    await waitFor(() =>
      expect(api.current().choices.baseAbilityScores).toEqual({
        int: 15,
        con: 14,
        dex: 13,
        wis: 12,
        cha: 10,
        str: 8,
      }),
    );
    const intelligence = await screen.findByLabelText("Intelligence");
    await waitFor(() => expect((intelligence as HTMLSelectElement).value).toBe("15"));
  });

  it("suggests class skills among those on offer", async () => {
    const api = mockApi({ step: "skills", choices: withScores });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText(/For a wizard: Arcana, Investigation\./)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Choose the suggested skills" }));
    await waitFor(() =>
      expect(api.current().choices.chosenSkills).toEqual(["arcana", "investigation"]),
    );
  });

  it("suggests spells from the class list", async () => {
    const api = mockApi({ step: "spells", choices: withScores });
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Choose the suggested spells" }));
    await waitFor(() => {
      expect(api.current().choices.cantrips).toEqual(["fire-bolt", "mage-hand"]);
      expect(api.current().choices.spells).toEqual(["magic-missile", "shield"]);
    });
  });
});

describe("Creation wizard: ready-made characters", () => {
  it("fills every step from a preset and opens the summary to check it", async () => {
    const api = mockApi();
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Use the sturdy soldier" }));
    const heading = await screen.findByRole("heading", { level: 2, name: /Summary/ });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    const { choices } = api.current();
    expect(choices.species).toBe("human");
    expect(choices.class).toBe("fighter");
    expect(choices.abilityMethod).toBe("standard-array");
    expect(choices.baseAbilityScores?.str).toBe(15);
    expect(choices.chosenSkills).toHaveLength(2);
    expect(choices.equipment).toEqual([0]);
    expect(screen.getByText(/Sturdy soldier ready: check the choices/)).toBeDefined();
  });

  it("is offered only while the draft is empty", async () => {
    mockApi({ choices: { ...EMPTY_DRAFT_CHOICES, species: "human" } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    await screen.findByRole("heading", { level: 2, name: /Species/ });
    expect(screen.queryByRole("region", { name: /Quick start/ })).toBeNull();
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockApi();
    const { container } = render(<CreationWizard draftId={DRAFT_ID} />);
    await screen.findByRole("region", { name: /Quick start/ });
    await screen.findByRole("radio", { name: "Human" });
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
