import type { DiceRoll, DiceRollsPage } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_POOL } from "../palette";
import { ADVANTAGE_ROLL, REROLL_ROLL } from "../test-fixtures";
import { DiceHistory, HISTORY_PAGE_SIZE } from "./DiceHistory";

afterEach(cleanup);

/** History roll, numbered to get a distinct id and total. */
function rollNumber(n: number, overrides: Partial<DiceRoll> = {}): DiceRoll {
  return {
    ...ADVANTAGE_ROLL,
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    label: null,
    total: n,
    ...overrides,
  };
}

const page = (rolls: DiceRoll[], nextCursor: string | null = null): DiceRollsPage => ({
  rolls,
  nextCursor,
});

function setup(load: (query: { limit?: number; before?: string }) => Promise<DiceRollsPage>) {
  const onReroll = vi.fn();
  const onClose = vi.fn();
  const view = render(
    <DiceHistory load={load} latest={null} onReroll={onReroll} onClose={onClose} />,
  );
  return { ...view, onReroll, onClose };
}

const items = () =>
  within(screen.getByRole("dialog"))
    .getAllByRole("button", { expanded: false })
    .concat(within(screen.getByRole("dialog")).queryAllByRole("button", { expanded: true }));

describe("DiceHistory", () => {
  it("loads the first page on open and focuses its heading", async () => {
    const load = vi.fn().mockResolvedValue(page([rollNumber(3), rollNumber(2)]));
    setup(load);
    expect(load).toHaveBeenCalledWith({ limit: HISTORY_PAGE_SIZE });
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Roll history" }));
    await screen.findByText("3");
    expect(screen.getByText("2")).toBeDefined();
  });

  it("shows the label, otherwise the expression", async () => {
    setup(vi.fn().mockResolvedValue(page([rollNumber(1, { label: "Attack" }), rollNumber(2)])));
    expect(await screen.findByText("Attack")).toBeDefined();
    expect(screen.getByText("2d20kh1 + 5")).toBeDefined();
  });

  it('loads more with "Show more", up to the last page', async () => {
    const first = page([rollNumber(4), rollNumber(3)], rollNumber(3).id);
    const second = page([rollNumber(2), rollNumber(1)]);
    const load = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    setup(load);
    fireEvent.click(await screen.findByRole("button", { name: "Show more" }));
    await screen.findByText("1");
    expect(load).toHaveBeenLastCalledWith({ limit: HISTORY_PAGE_SIZE, before: rollNumber(3).id });
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("says when there are no rolls yet", async () => {
    setup(vi.fn().mockResolvedValue(page([])));
    expect(await screen.findByText("No rolls yet.")).toBeDefined();
  });

  it("warns if the history fails to load, and allows trying again", async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(page([rollNumber(7)]));
    setup(load);
    const alert = await screen.findByRole("alert");
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("7")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a roll's details and offers to roll it again", async () => {
    const { onReroll } = setup(vi.fn().mockResolvedValue(page([ADVANTAGE_ROLL])));
    const item = await screen.findByRole("button", { expanded: false, name: /Attack/ });
    fireEvent.click(item);
    expect(item.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("heading", { level: 3, name: /2d20kh1 \+ 5/ })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Roll again" }));
    expect(onReroll).toHaveBeenCalledWith({
      pool: { ...EMPTY_POOL, 20: 1 },
      bonus: 5,
      mode: "advantage",
    });
  });

  it("explains why a roll from elsewhere cannot be rolled again", async () => {
    setup(vi.fn().mockResolvedValue(page([REROLL_ROLL])));
    fireEvent.click(await screen.findByRole("button", { expanded: false, name: /Attack/ }));
    const button = screen.getByRole("button", { name: "Roll again" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("aria-describedby")).not.toBeNull();
    expect(screen.getByText(/cannot rebuild this roll/)).toBeDefined();
  });

  it("adds the roll just made to the top", async () => {
    const load = vi.fn().mockResolvedValue(page([rollNumber(1)]));
    const { rerender } = render(
      <DiceHistory load={load} latest={null} onReroll={vi.fn()} onClose={vi.fn()} />,
    );
    await screen.findByText("1");
    rerender(
      <DiceHistory load={load} latest={rollNumber(9)} onReroll={vi.fn()} onClose={vi.fn()} />,
    );
    expect(items()[0]!.textContent).toContain("9");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("closes with Escape", async () => {
    const { onClose } = setup(vi.fn().mockResolvedValue(page([])));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = setup(vi.fn().mockResolvedValue(page([ADVANTAGE_ROLL, REROLL_ROLL])));
    fireEvent.click((await screen.findAllByRole("button", { expanded: false }))[0]!);
    await waitFor(async () => expect((await axe.run(container)).violations).toEqual([]));
  });
});
