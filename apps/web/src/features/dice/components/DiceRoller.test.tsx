import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_POOL } from "../palette";
import { ADVANTAGE_ROLL } from "../test-fixtures";
import { DiceRoller } from "./DiceRoller";

// jsdom ne dessine pas en 3D : le plateau montre son message, et le jet s'affiche tout de suite.
vi.mock("../tray/webgl", () => ({ supportsWebGL: () => false, prefersReducedMotion: () => true }));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const rollButton = () => screen.getByRole("button", { name: /Lancer les dés|Les dés roulent/ });
const add = (sides: number) =>
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Ajouter un d${sides}\\b`) }));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("DiceRoller", () => {
  it("commence avec un d20 sur le plateau", () => {
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.getByText("Jet : 1d20")).toBeDefined();
    expect(screen.getByRole("button", { name: "Ajouter un d20 (1 sur le plateau)" })).toBeDefined();
  });

  it("compose le jet avec la palette et le bonus", () => {
    render(<DiceRoller roll={vi.fn()} />);
    add(6);
    add(6);
    add(100);
    press("Augmenter le bonus");
    press("Augmenter le bonus");
    expect(screen.getByText("Jet : 2d6 + 1d20 + 1d100 + 2")).toBeDefined();
    press("Diminuer le bonus");
    press("Diminuer le bonus");
    press("Diminuer le bonus");
    expect(screen.getByText("Jet : 2d6 + 1d20 + 1d100 - 1")).toBeDefined();
  });

  it("vide le plateau et désactive alors le lancer", () => {
    render(<DiceRoller roll={vi.fn()} />);
    press("Vider le plateau");
    expect(screen.getByText("Aucun dé choisi.")).toBeDefined();
    expect(rollButton()).toHaveProperty("disabled", true);
  });

  it("propose l'avantage seulement avec exactement un d20", () => {
    render(<DiceRoller roll={vi.fn()} />);
    const advantage = screen.getByRole("button", { name: "Avantage" });
    expect(advantage).toHaveProperty("disabled", false);
    fireEvent.click(advantage);
    expect(advantage.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Jet : 2d20kh1")).toBeDefined();
    press("Désavantage");
    expect(screen.getByText("Jet : 2d20kl1")).toBeDefined();
    add(20);
    expect(screen.getByRole("button", { name: "Avantage" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Normal" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByText("Jet : 2d20")).toBeDefined();
  });

  it("lance le jet composé avec le libellé, puis affiche le résultat", async () => {
    const roll = vi.fn().mockResolvedValue(ADVANTAGE_ROLL);
    const onRolled = vi.fn();
    render(<DiceRoller roll={roll} onRolled={onRolled} />);
    press("Avantage");
    for (let i = 0; i < 5; i += 1) press("Augmenter le bonus");
    fireEvent.change(screen.getByRole("textbox", { name: "Libellé (facultatif)" }), {
      target: { value: "  Attaque " },
    });
    fireEvent.click(rollButton());

    await waitFor(() => expect(screen.getByText("Total : 20")).toBeDefined());
    expect(roll).toHaveBeenCalledWith({ expression: "2d20kh1 + 5", label: "Attaque" });
    expect(onRolled).toHaveBeenCalledWith(ADVANTAGE_ROLL);
    const dice = screen.getByRole("list", { name: "Dés du groupe 2d20" });
    expect(within(dice).getByText("(écarté)")).toBeDefined();
  });

  it("n'envoie pas de libellé vide", async () => {
    const roll = vi.fn().mockResolvedValue(ADVANTAGE_ROLL);
    render(<DiceRoller roll={roll} initialPool={{ ...EMPTY_POOL, 8: 1 }} />);
    fireEvent.click(rollButton());
    await waitFor(() => expect(roll).toHaveBeenCalledWith({ expression: "1d8" }));
  });

  it("bloque la palette pendant que les dés roulent", async () => {
    let answer: (value: typeof ADVANTAGE_ROLL) => void = () => {};
    render(<DiceRoller roll={() => new Promise((resolve) => (answer = resolve))} />);
    fireEvent.click(rollButton());
    expect(rollButton().textContent).toBe("Les dés roulent…");
    expect(screen.getByRole("button", { name: /^Ajouter un d6/ })).toHaveProperty("disabled", true);
    answer(ADVANTAGE_ROLL);
    await screen.findByText("Total : 20");
    expect(rollButton().textContent).toBe("Lancer les dés");
  });

  it("annonce le résultat aux lecteurs d'écran", async () => {
    render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} />);
    fireEvent.click(rollButton());
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "Résultat du jet" }).textContent).toBe(
        "Attaque : 20. 2d20kh1 [15, (9)] + 5 = 20",
      ),
    );
  });

  it("coupe le bruitage et s'en souvient", () => {
    render(<DiceRoller roll={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: "Bruitage" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    cleanup();
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Bruitage" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("n'a pas d'historique si la vue n'en donne pas", () => {
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Historique" })).toBeNull();
  });

  it("ouvre l'historique, relance un jet dans la palette et rend le focus", async () => {
    const history = vi.fn().mockResolvedValue({ rolls: [ADVANTAGE_ROLL], nextCursor: null });
    render(<DiceRoller roll={vi.fn()} history={history} initialPool={{ ...EMPTY_POOL, 6: 2 }} />);
    const open = screen.getByRole("button", { name: "Historique" });
    fireEvent.click(open);
    expect(open.getAttribute("aria-expanded")).toBe("true");
    const drawer = screen.getByRole("dialog", { name: "Historique des jets" });
    fireEvent.click(
      await within(drawer).findByRole("button", { expanded: false, name: /Attaque/ }),
    );
    fireEvent.click(within(drawer).getByRole("button", { name: "Relancer ce jet" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Jet : 2d20kh1 + 5")).toBeDefined();
    expect(document.activeElement).toBe(open);
  });

  it("ajoute le jet qu'on vient de lancer en haut de l'historique ouvert", async () => {
    const history = vi.fn().mockResolvedValue({ rolls: [], nextCursor: null });
    render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} history={history} />);
    fireEvent.click(screen.getByRole("button", { name: "Historique" }));
    const drawer = screen.getByRole("dialog");
    await within(drawer).findByText("Aucun jet pour l'instant.");
    fireEvent.click(rollButton());
    expect(await within(drawer).findByRole("button", { name: /Attaque/ })).toBeDefined();
  });

  it("dit quand le plateau 3D n'est pas disponible", () => {
    render(<DiceRoller roll={vi.fn()} />);
    expect(screen.getByText(/Le plateau 3D n'est pas disponible/)).toBeDefined();
  });

  it("prévient quand le jet n'a pas pu être lancé", async () => {
    render(<DiceRoller roll={vi.fn().mockRejectedValue(new TypeError("fetch failed"))} />);
    fireEvent.click(rollButton());
    expect((await screen.findByRole("alert")).textContent).toMatch(/n'a pas pu être lancé/);
    expect(rollButton()).toHaveProperty("disabled", false);
  });

  it("ne présente aucune violation d'accessibilité détectable, avec un résultat", async () => {
    const { container } = render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} />);
    fireEvent.click(rollButton());
    await screen.findByText("Total : 20");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
