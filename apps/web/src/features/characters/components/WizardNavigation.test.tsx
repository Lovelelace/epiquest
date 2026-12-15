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
const origin = {
  ...EMPTY_DRAFT_CHOICES,
  species: "high-elf",
  class: "wizard",
  background: "acolyte",
  abilityMethod: "standard-array" as const,
  baseAbilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
};
const complete = {
  ...origin,
  name: "Elara",
  chosenSkills: ["arcana" as const, "history" as const],
  equipment: [1],
  cantrips: ["fire-bolt", "light"],
  spells: ["magic-missile", "shield"],
};

function stepList() {
  return within(screen.getByRole("navigation", { name: "Creation steps" }));
}

describe("Creation wizard: going back to any step", () => {
  it("opens a completed step from the step list", async () => {
    const api = mockApi({ step: "skills", choices: origin });
    render(<CreationWizard draftId={DRAFT_ID} />);
    await screen.findByRole("heading", { level: 2, name: /Skills/ });
    fireEvent.click(stepList().getByRole("button", { name: "2. Class, done" }));
    await waitFor(() => expect(api.current().step).toBe("class"));
    const heading = await screen.findByRole("heading", { level: 2, name: /Step 2 of \d+: Class/ });
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it("says in text which steps are done, to complete or not available yet", async () => {
    mockApi({ step: "skills", choices: origin });
    render(<CreationWizard draftId={DRAFT_ID} />);
    await screen.findByRole("heading", { level: 2, name: /Skills/ });
    expect(
      stepList()
        .getByText(/5\. Skills/)
        .closest("[aria-current]"),
    ).not.toBeNull();
    expect(stepList().getByText(/, current step/)).toBeDefined();
    // The steps after the first incomplete one cannot be opened yet.
    expect(stepList().queryByRole("button", { name: /Equipment/ })).toBeNull();
    expect(stepList().getByText(/6\. Equipment/).textContent).toContain("not available yet");
  });
});

describe("Creation wizard: nothing can be forgotten", () => {
  it("keeps the next step locked until every class skill is chosen", async () => {
    mockApi({ step: "skills", choices: { ...origin, chosenSkills: ["arcana"] } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    const next = await screen.findByRole("button", { name: "Next: Equipment" });
    expect(next.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Choose 1 more class skill to continue.")).toBeDefined();
  });

  it("keeps the next step locked until every cantrip and spell is chosen", async () => {
    mockApi({ step: "spells", choices: { ...complete, cantrips: ["light"], spells: [] } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    const next = await screen.findByRole("button", { name: "Next: Summary" });
    expect(next.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Choose 1 more cantrip to continue.")).toBeDefined();
  });

  it("warns before a class change clears the choices that depend on it", async () => {
    mockApi({ step: "class", choices: complete });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(
      await screen.findByText(/changing the class clears your skills, subclass, spells/),
    ).toBeDefined();
  });

  it("announces cleared choices and points to the step to redo", async () => {
    const api = mockApi({ step: "class", choices: complete });
    render(<CreationWizard draftId={DRAFT_ID} />);
    // The fake server clears the dependent choices like the real one.
    api.clearOnClassChange();
    fireEvent.click(await screen.findByRole("radio", { name: "Fighter" }));
    expect(await screen.findByText(/The class changed: your skills/)).toBeDefined();
    expect(stepList().getByRole("button", { name: "5. Skills, to complete" })).toBeDefined();
  });

  it("lists every choice on the summary, with a way to change each one", async () => {
    const api = mockApi({ step: "summary", choices: complete });
    render(<CreationWizard draftId={DRAFT_ID} />);
    const review = within(await screen.findByRole("region", { name: "Check your choices" }));
    expect(await review.findByText("High Elf")).toBeDefined();
    expect(review.getByText("Arcana, History")).toBeDefined();
    expect(review.getByText("1 × Dagger")).toBeDefined();
    expect(review.getByText("Fire Bolt, Light, Magic Missile, Shield")).toBeDefined();
    fireEvent.click(review.getByRole("button", { name: "Change equipment" }));
    await waitFor(() => expect(api.current().step).toBe("equipment"));
  });

  it("flags a missing choice on the summary", async () => {
    mockApi({ step: "summary", choices: { ...complete, spells: ["shield"] } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(await screen.findByText("Choose 1 more 1st-level spell to continue.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Go to Spells" })).toBeDefined();
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockApi({ step: "summary", choices: complete });
    const { container } = render(<CreationWizard draftId={DRAFT_ID} />);
    await screen.findByText("High Elf");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
