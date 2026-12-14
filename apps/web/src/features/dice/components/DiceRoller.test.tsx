import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_POOL } from "../palette";
import { ADVANTAGE_ROLL } from "../test-fixtures";
import { DiceRoller } from "./DiceRoller";

// jsdom cannot draw in 3D: the dice tray shows its message, and the roll is shown immediately.
vi.mock("../tray/webgl", () => ({ supportsWebGL: () => false, prefersReducedMotion: () => true }));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const rollButton = () => screen.getByRole("button", { name: /Roll the dice|Rolling/ });
const add = (sides: number) =>
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Add a d${sides}\\b`) }));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("DiceRoller", () => {
  it("starts with one d20 in the tray", () => {
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.getByText("Roll: 1d20")).toBeDefined();
    expect(screen.getByRole("button", { name: "Add a d20 (1 in the tray)" })).toBeDefined();
  });

  it("builds the roll with the palette and the bonus", () => {
    render(<DiceRoller roll={vi.fn()} />);
    add(6);
    add(6);
    add(100);
    press("Increase bonus");
    press("Increase bonus");
    expect(screen.getByText("Roll: 2d6 + 1d20 + 1d100 + 2")).toBeDefined();
    press("Decrease bonus");
    press("Decrease bonus");
    press("Decrease bonus");
    expect(screen.getByText("Roll: 2d6 + 1d20 + 1d100 - 1")).toBeDefined();
  });

  it("clears the tray and then disables rolling", () => {
    render(<DiceRoller roll={vi.fn()} />);
    press("Clear the tray");
    expect(screen.getByText("No dice chosen.")).toBeDefined();
    expect(rollButton()).toHaveProperty("disabled", true);
  });

  it("offers advantage only with exactly one d20", () => {
    render(<DiceRoller roll={vi.fn()} />);
    const advantage = screen.getByRole("button", { name: "Advantage" });
    expect(advantage).toHaveProperty("disabled", false);
    fireEvent.click(advantage);
    expect(advantage.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Roll: 2d20kh1")).toBeDefined();
    press("Disadvantage");
    expect(screen.getByText("Roll: 2d20kl1")).toBeDefined();
    add(20);
    expect(screen.getByRole("button", { name: "Advantage" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Normal" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByText("Roll: 2d20")).toBeDefined();
  });

  it("makes the built roll with the label, then shows the result", async () => {
    const roll = vi.fn().mockResolvedValue(ADVANTAGE_ROLL);
    const onRolled = vi.fn();
    render(<DiceRoller roll={roll} onRolled={onRolled} />);
    press("Advantage");
    for (let i = 0; i < 5; i += 1) press("Increase bonus");
    fireEvent.change(screen.getByRole("textbox", { name: "Label (optional)" }), {
      target: { value: "  Attack " },
    });
    fireEvent.click(rollButton());

    await waitFor(() => expect(screen.getByText("Total: 20")).toBeDefined());
    expect(roll).toHaveBeenCalledWith({ expression: "2d20kh1 + 5", label: "Attack" });
    expect(onRolled).toHaveBeenCalledWith(ADVANTAGE_ROLL);
    const dice = screen.getByRole("list", { name: "Dice in group 2d20" });
    expect(within(dice).getByText("(dropped)")).toBeDefined();
  });

  it("does not send an empty label", async () => {
    const roll = vi.fn().mockResolvedValue(ADVANTAGE_ROLL);
    render(<DiceRoller roll={roll} initialPool={{ ...EMPTY_POOL, 8: 1 }} />);
    fireEvent.click(rollButton());
    await waitFor(() => expect(roll).toHaveBeenCalledWith({ expression: "1d8" }));
  });

  it("locks the palette while the dice roll", async () => {
    let answer: (value: typeof ADVANTAGE_ROLL) => void = () => {};
    render(<DiceRoller roll={() => new Promise((resolve) => (answer = resolve))} />);
    fireEvent.click(rollButton());
    expect(rollButton().textContent).toBe("Rolling…");
    expect(screen.getByRole("button", { name: /^Add a d6/ })).toHaveProperty("disabled", true);
    answer(ADVANTAGE_ROLL);
    await screen.findByText("Total: 20");
    expect(rollButton().textContent).toBe("Roll the dice");
  });

  it("announces the result to screen readers", async () => {
    render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} />);
    fireEvent.click(rollButton());
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "Roll result" }).textContent).toBe(
        "Attack: 20. 2d20kh1 [15, (9)] + 5 = 20",
      ),
    );
  });

  it("mutes the sound effects and remembers it", () => {
    render(<DiceRoller roll={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: "Sound effects" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    cleanup();
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Sound effects" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("has no history if the view provides none", () => {
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "History" })).toBeNull();
  });

  it("opens the history, puts a roll back in the palette and returns focus", async () => {
    const history = vi.fn().mockResolvedValue({ rolls: [ADVANTAGE_ROLL], nextCursor: null });
    render(<DiceRoller roll={vi.fn()} history={history} initialPool={{ ...EMPTY_POOL, 6: 2 }} />);
    const open = screen.getByRole("button", { name: "History" });
    fireEvent.click(open);
    expect(open.getAttribute("aria-expanded")).toBe("true");
    const drawer = screen.getByRole("dialog", { name: "Roll history" });
    fireEvent.click(await within(drawer).findByRole("button", { expanded: false, name: /Attack/ }));
    fireEvent.click(within(drawer).getByRole("button", { name: "Roll again" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Roll: 2d20kh1 + 5")).toBeDefined();
    expect(document.activeElement).toBe(open);
  });

  it("adds the roll just made to the top of the open history", async () => {
    const history = vi.fn().mockResolvedValue({ rolls: [], nextCursor: null });
    render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} history={history} />);
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    const drawer = screen.getByRole("dialog");
    await within(drawer).findByText("No rolls yet.");
    fireEvent.click(rollButton());
    expect(await within(drawer).findByRole("button", { name: /Attack/ })).toBeDefined();
  });

  it("says when the 3D dice tray is not available", () => {
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.getByText(/The 3D dice tray is not available/)).toBeDefined();
  });

  it("warns when the roll could not be made", async () => {
    render(<DiceRoller roll={vi.fn().mockRejectedValue(new TypeError("fetch failed"))} />);
    fireEvent.click(rollButton());
    expect((await screen.findByRole("alert")).textContent).toMatch(/could not be made/);
    expect(rollButton()).toHaveProperty("disabled", false);
  });

  it("has no detectable accessibility violations, with a result", async () => {
    const { container } = render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} />);
    fireEvent.click(rollButton());
    await screen.findByText("Total: 20");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
