import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { DiceOdds } from "./DiceOdds";

afterEach(cleanup);

const normal = (text: string | null) => (text ?? "").replace(/\u202f|\u00a0/g, " ");

describe("DiceOdds", () => {
  it("invite à choisir des dés tant que le jet est vide", () => {
    render(<DiceOdds expression="" />);
    expect(screen.getByText("Choisissez des dés pour voir leurs probabilités.")).toBeDefined();
  });

  it("trace une barre par total pour un petit jet", async () => {
    render(<DiceOdds expression="2d6" />);
    const chart = await screen.findByRole("img", { name: /de 2 à 12/ });
    expect(chart.querySelectorAll("path")).toHaveLength(11);
  });

  it("trace une courbe pour un gros jet", async () => {
    render(<DiceOdds expression="12d6" />);
    const chart = await screen.findByRole("img", { name: /de 12 à 72/ });
    expect(chart.querySelectorAll("path").length).toBeLessThan(5);
  });

  it("donne la chance d'atteindre une valeur", async () => {
    render(<DiceOdds expression="2d6" />);
    await screen.findByRole("img");
    fireEvent.change(screen.getByRole("spinbutton", { name: "Atteindre au moins" }), {
      target: { value: "8" },
    });
    expect(normal(screen.getByText(/Chance d'atteindre 8/).parentElement!.textContent)).toBe(
      "Chance d'atteindre 8 : 41,7 %",
    );
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "13" } });
    expect(normal(screen.getByText(/Chance d'atteindre 13/).parentElement!.textContent)).toContain(
      "0 %",
    );
  });

  it("colore les barres qui atteignent la valeur", async () => {
    render(<DiceOdds expression="1d4" />);
    const chart = await screen.findByRole("img");
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "3" } });
    const fills = [...chart.querySelectorAll("path")].map((bar) => bar.getAttribute("fill"));
    expect(fills).toEqual(["#64748b", "#64748b", "#fbbf24", "#fbbf24"]);
  });

  it("donne toutes les valeurs dans un tableau", async () => {
    render(<DiceOdds expression="1d4 + 1" />);
    await screen.findByRole("img");
    const details = screen.getByText("Tableau des valeurs").closest("details")!;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(5);
    expect(normal(rows[1]!.textContent)).toBe("225 %100 %");
    expect(normal(rows[4]!.textContent)).toBe("525 %25 %");
  });

  it("ne présente aucune violation d'accessibilité détectable", async () => {
    const { container } = render(<DiceOdds expression="2d6 + 3" />);
    await screen.findByRole("img");
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "10" } });
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
