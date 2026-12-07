import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/lib/http";
import { ADVANTAGE_ROLL } from "../test-fixtures";
import { DiceRoller } from "./DiceRoller";

afterEach(cleanup);

const expressionInput = () => screen.getByRole("textbox", { name: "Expression" });
const rollButton = () => screen.getByRole("button", { name: "Lancer" });
const type = (value: string) => fireEvent.change(expressionInput(), { target: { value } });

describe("DiceRoller", () => {
  it("garde le bouton désactivé tant que l'expression est vide", () => {
    render(<DiceRoller roll={vi.fn()} />);
    expect(rollButton()).toHaveProperty("disabled", true);
  });

  it("signale une erreur dès la saisie, avec le champ marqué invalide", () => {
    render(<DiceRoller roll={vi.fn()} />);
    type("2d7");
    expect(screen.getByText(/Le dé à 7 faces n'existe pas/)).toBeDefined();
    expect(expressionInput().getAttribute("aria-invalid")).toBe("true");
    expect(rollButton()).toHaveProperty("disabled", true);
  });

  it("surligne la partie fautive de l'expression", () => {
    const { container } = render(<DiceRoller roll={vi.fn()} />);
    type("2d6 + 1d7");
    expect(container.querySelector("mark")?.textContent).toBe("7");
  });

  it("lance le jet avec l'expression et le libellé, puis affiche le résultat", async () => {
    const roll = vi.fn().mockResolvedValue(ADVANTAGE_ROLL);
    const onRolled = vi.fn();
    render(<DiceRoller roll={roll} onRolled={onRolled} />);
    type("2d20ro1kh1+5");
    fireEvent.change(screen.getByRole("textbox", { name: "Libellé (facultatif)" }), {
      target: { value: "  Attaque " },
    });
    fireEvent.click(rollButton());

    await waitFor(() => expect(screen.getByText("Total : 20")).toBeDefined());
    expect(roll).toHaveBeenCalledWith({ expression: "2d20ro1kh1+5", label: "Attaque" });
    expect(onRolled).toHaveBeenCalledWith(ADVANTAGE_ROLL);
    expect(screen.getByText("2d20ro1kh1 [1→15, (9)] + 5 = 20")).toBeDefined();
  });

  it("n'envoie pas de libellé vide", async () => {
    const roll = vi.fn().mockResolvedValue(ADVANTAGE_ROLL);
    render(<DiceRoller roll={roll} />);
    type("1d20");
    fireEvent.click(rollButton());
    await waitFor(() => expect(roll).toHaveBeenCalledWith({ expression: "1d20" }));
  });

  it("dit en toutes lettres quels dés sont relancés ou écartés", async () => {
    render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} />);
    type("2d20ro1kh1+5");
    fireEvent.click(rollButton());
    const dice = await screen.findByRole("list", { name: "Dés du groupe 2d20" });
    expect(dice.textContent).toContain("15, relancé (premier résultat : 1)");
    expect(dice.textContent).toContain("(écarté)");
  });

  it("annonce le résultat aux lecteurs d'écran", async () => {
    render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} />);
    type("2d20ro1kh1+5");
    fireEvent.click(rollButton());
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "Résultat du jet" }).textContent).toBe(
        "Attaque : 20. 2d20ro1kh1 [1→15, (9)] + 5 = 20",
      ),
    );
  });

  it("affiche sous le champ l'erreur renvoyée par le serveur, avec sa position", async () => {
    const roll = vi.fn().mockRejectedValue(
      new ApiError(400, "DIVISION_BY_ZERO", "Division par zéro : le diviseur « 0 » vaut 0.", {
        span: { start: 4, end: 5 },
      }),
    );
    const { container } = render(<DiceRoller roll={roll} />);
    type("1d6/0");
    fireEvent.click(rollButton());
    await waitFor(() => expect(screen.getByText(/Division par zéro/)).toBeDefined());
    expect(container.querySelector("mark")?.textContent).toBe("0");
    type("1d6/2");
    expect(screen.queryByText(/Division par zéro/)).toBeNull();
  });

  it("prévient quand le jet n'a pas pu être lancé", async () => {
    render(<DiceRoller roll={vi.fn().mockRejectedValue(new TypeError("fetch failed"))} />);
    type("1d20");
    fireEvent.click(rollButton());
    expect((await screen.findByRole("alert")).textContent).toMatch(/n'a pas pu être lancé/);
  });

  it("ne présente aucune violation d'accessibilité détectable, avec une erreur et un résultat", async () => {
    const { container } = render(<DiceRoller roll={vi.fn().mockResolvedValue(ADVANTAGE_ROLL)} />);
    type("2d20ro1kh1+5");
    fireEvent.click(rollButton());
    await screen.findByText("Total : 20");
    type("2d7");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
