import type { DiceRoll, DiceRollsPage } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_POOL } from "../palette";
import { ADVANTAGE_ROLL, REROLL_ROLL } from "../test-fixtures";
import { DiceHistory, HISTORY_PAGE_SIZE } from "./DiceHistory";

afterEach(cleanup);

/** Jet de l'historique, numéroté pour avoir un identifiant et un total distincts. */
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
  it("charge la première page à l'ouverture et met le focus sur son titre", async () => {
    const load = vi.fn().mockResolvedValue(page([rollNumber(3), rollNumber(2)]));
    setup(load);
    expect(load).toHaveBeenCalledWith({ limit: HISTORY_PAGE_SIZE });
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Historique des jets" }),
    );
    await screen.findByText("3");
    expect(screen.getByText("2")).toBeDefined();
  });

  it("montre le libellé, sinon l'expression", async () => {
    setup(vi.fn().mockResolvedValue(page([rollNumber(1, { label: "Attaque" }), rollNumber(2)])));
    expect(await screen.findByText("Attaque")).toBeDefined();
    expect(screen.getByText("2d20kh1 + 5")).toBeDefined();
  });

  it("charge la suite avec « Voir plus », jusqu'à la dernière page", async () => {
    const first = page([rollNumber(4), rollNumber(3)], rollNumber(3).id);
    const second = page([rollNumber(2), rollNumber(1)]);
    const load = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    setup(load);
    fireEvent.click(await screen.findByRole("button", { name: "Voir plus" }));
    await screen.findByText("1");
    expect(load).toHaveBeenLastCalledWith({ limit: HISTORY_PAGE_SIZE, before: rollNumber(3).id });
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();
  });

  it("dit quand il n'y a encore aucun jet", async () => {
    setup(vi.fn().mockResolvedValue(page([])));
    expect(await screen.findByText("Aucun jet pour l'instant.")).toBeDefined();
  });

  it("prévient si l'historique ne se charge pas, et permet de réessayer", async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(page([rollNumber(7)]));
    setup(load);
    const alert = await screen.findByRole("alert");
    fireEvent.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("7")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("montre le détail d'un jet et propose de le relancer", async () => {
    const { onReroll } = setup(vi.fn().mockResolvedValue(page([ADVANTAGE_ROLL])));
    const item = await screen.findByRole("button", { expanded: false, name: /Attaque/ });
    fireEvent.click(item);
    expect(item.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("heading", { level: 3, name: /2d20kh1 \+ 5/ })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Relancer ce jet" }));
    expect(onReroll).toHaveBeenCalledWith({
      pool: { ...EMPTY_POOL, 20: 1 },
      bonus: 5,
      mode: "advantage",
    });
  });

  it("explique pourquoi un jet venu d'ailleurs ne peut pas être relancé", async () => {
    setup(vi.fn().mockResolvedValue(page([REROLL_ROLL])));
    fireEvent.click(await screen.findByRole("button", { expanded: false, name: /Attaque/ }));
    const button = screen.getByRole("button", { name: "Relancer ce jet" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("aria-describedby")).not.toBeNull();
    expect(screen.getByText(/ne sait pas recomposer ce jet/)).toBeDefined();
  });

  it("ajoute en haut le jet qu'on vient de lancer", async () => {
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

  it("se ferme avec Échap", async () => {
    const { onClose } = setup(vi.fn().mockResolvedValue(page([])));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("ne présente aucune violation d'accessibilité détectable", async () => {
    const { container } = setup(vi.fn().mockResolvedValue(page([ADVANTAGE_ROLL, REROLL_ROLL])));
    fireEvent.click((await screen.findAllByRole("button", { expanded: false }))[0]!);
    await waitFor(async () => expect((await axe.run(container)).violations).toEqual([]));
  });
});
