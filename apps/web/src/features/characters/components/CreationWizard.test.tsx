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

describe("Creation wizard: species, class, background", () => {
  it("announces the current step and marks it in the step list", async () => {
    mockApi();
    render(<CreationWizard draftId={DRAFT_ID} />);
    expect(
      await screen.findByRole("heading", { level: 2, name: /Step 1 of \d+: Species/ }),
    ).toBeDefined();
    expect(screen.getByText("1. Species").getAttribute("aria-current")).toBe("step");
  });

  it("blocks the next step until something is chosen", async () => {
    mockApi();
    render(<CreationWizard draftId={DRAFT_ID} />);
    const next = await screen.findByRole("button", { name: "Next: Class" });
    expect(next.hasAttribute("disabled")).toBe(true);
  });

  it("saves the chosen subspecies to the server-side draft", async () => {
    const api = mockApi();
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("radio", { name: "Elf" }));
    fireEvent.click(await screen.findByRole("radio", { name: "High Elf" }));
    await waitFor(() => expect(api.current().choices.species).toBe("high-elf"));
  });

  it("goes back without losing choices", async () => {
    const api = mockApi({
      step: "class",
      choices: { ...mockApi().current().choices, species: "human" },
    });
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("radio", { name: "Wizard" }));
    await waitFor(() => expect(api.current().choices.class).toBe("wizard"));
    fireEvent.click(screen.getByRole("button", { name: "Previous: Species" }));
    const human = await screen.findByRole("radio", { name: "Human" });
    expect((human as HTMLInputElement).checked).toBe(true);
    fireEvent.click(await screen.findByRole("button", { name: "Next: Class" }));
    const wizard = await screen.findByRole("radio", { name: "Wizard" });
    expect((wizard as HTMLInputElement).checked).toBe(true);
  });

  it("moves focus to the new step's heading", async () => {
    mockApi({ choices: { ...mockApi().current().choices, species: "human" } });
    render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Next: Class" }));
    const heading = await screen.findByRole("heading", { level: 2, name: /Class/ });
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockApi({ step: "class" });
    const { container } = render(<CreationWizard draftId={DRAFT_ID} />);
    fireEvent.click(await screen.findByRole("radio", { name: "Wizard" }));
    await screen.findByRole("heading", { level: 3, name: "Wizard" });
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
