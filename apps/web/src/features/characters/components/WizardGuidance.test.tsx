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

  it("explains and applies the strongest point buy, species bonuses included", async () => {
    const api = mockApi({ step: "abilities", choices: wizardOrigin });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText(/Point buy gives the strongest scores/)).toBeDefined();
    // The species gives +2 Dexterity and +1 Intelligence: 15 + 1 and 14 + 2 both reach 16.
    expect(screen.getByText("Intelligence 16 (15 + 1 species)")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Use the strongest point buy" }));
    await waitFor(() => {
      expect(api.current().choices.abilityMethod).toBe("point-buy");
      expect(api.current().choices.baseAbilityScores).toEqual({
        str: 8,
        dex: 14,
        con: 14,
        int: 15,
        wis: 12,
        cha: 8,
      });
    });
  });

  it("places the standard array where it counts most", async () => {
    mockApi({ step: "abilities", choices: { ...wizardOrigin, abilityMethod: "standard-array" } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(
      await screen.findByRole("button", { name: "Use the strongest placement" }),
    ).toBeDefined();
  });

  it("gives the strongest skills with the reason for each", async () => {
    const api = mockApi({ step: "skills", choices: withScores });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText(/The strongest skills for a wizard/)).toBeDefined();
    expect(screen.getByText(/identifies magic and monsters/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Choose the strongest skills" }));
    await waitFor(() =>
      expect(api.current().choices.chosenSkills).toEqual(["arcana", "investigation"]),
    );
  });

  it("gives the strongest spells from the class list", async () => {
    const api = mockApi({ step: "spells", choices: withScores });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText(/\+5 Armor Class as a reaction/)).toBeDefined();
    fireEvent.click(await screen.findByRole("button", { name: "Choose the strongest spells" }));
    await waitFor(() => {
      expect(api.current().choices.cantrips).toEqual(["fire-bolt", "mage-hand"]);
      expect(api.current().choices.spells).toEqual(["shield", "sleep"]);
    });
  });

  it("ranks the classes and applies the strongest build for the chosen one", async () => {
    const api = mockApi({ step: "class", choices: wizardOrigin });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText(/Strongest: Cleric/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Apply the strongest wizard build" }));
    await screen.findByRole("heading", { level: 2, name: /Summary/ });
    expect(api.current().choices.species).toBe("rock-gnome");
    expect(api.current().choices.abilityMethod).toBe("point-buy");
  });

  it("names the strongest species once the class is known", async () => {
    mockApi({ choices: { ...EMPTY_DRAFT_CHOICES, class: "rogue" } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(
      await screen.findByText("The strongest species for a rogue is the Lightfoot Halfling."),
    ).toBeDefined();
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
    expect(choices.abilityMethod).toBe("point-buy");
    // 14 and 15 give the same +2: the optimizer spends the point elsewhere.
    expect(choices.baseAbilityScores?.str).toBe(14);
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
