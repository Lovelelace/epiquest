import { EMPTY_DRAFT_CHOICES } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../test-api";
import { CreationWizard } from "./CreationWizard";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  push.mockReset();
});

const DRAFT_ID = "11111111-1111-4111-8111-111111111111";
const choices = {
  ...EMPTY_DRAFT_CHOICES,
  species: "high-elf",
  class: "wizard",
  background: "acolyte",
  abilityMethod: "standard-array" as const,
  baseAbilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
};

describe("Creation wizard: skills, equipment, spells, summary", () => {
  it("offers only class skills not already proficient, up to the limit", async () => {
    const api = mockApi({ step: "skills", choices });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText("Perception, Insight, Religion")).toBeDefined();
    expect(screen.queryByRole("checkbox", { name: "Insight" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Arcana" }));
    await waitFor(() => expect(api.current().choices.chosenSkills).toEqual(["arcana"]));
    fireEvent.click(await screen.findByRole("checkbox", { name: "History" }));
    await waitFor(() => expect(api.current().choices.chosenSkills).toEqual(["arcana", "history"]));
    const investigation = await screen.findByRole("checkbox", { name: "Investigation" });
    expect(investigation.hasAttribute("disabled")).toBe(true);
  });

  it("saves the chosen equipment option", async () => {
    const api = mockApi({ step: "equipment", choices });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText("1 × Spellbook")).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: "1 × Dagger" }));
    await waitFor(() => expect(api.current().choices.equipment).toEqual([1]));
  });

  it("offers the class cantrips and 1st-level spells", async () => {
    const api = mockApi({ step: "spells", choices });
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Fire Bolt" }));
    await waitFor(() => expect(api.current().choices.cantrips).toEqual(["fire-bolt"]));
    expect(screen.getByRole("group", { name: "1st-level spells" })).toBeDefined();
    expect(screen.queryByRole("checkbox", { name: "Fireball" })).toBeNull();
  });

  it("lists what remains to fix, then creates the character and opens its sheet", async () => {
    const api = mockApi({ step: "summary", choices });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText("Give your character a name.")).toBeDefined();
    const name = screen.getByLabelText("Character name");
    fireEvent.change(name, { target: { value: "Elara" } });
    fireEvent.blur(name);
    await waitFor(() => expect(api.current().choices.name).toBe("Elara"));
    fireEvent.click(screen.getByRole("button", { name: "Create character" }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/characters/33333333-3333-4333-8333-333333333333"),
    );
  });

  it("announces the server's rejection", async () => {
    mockApi({ step: "summary", choices });
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Create character" }));
    expect((await screen.findByRole("alert")).textContent).toContain("does not follow the rules");
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockApi({ step: "skills", choices });
    const { container } = render(<CreationWizard draftId={DRAFT_ID} />);
    await screen.findByRole("checkbox", { name: "Arcana" });
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
