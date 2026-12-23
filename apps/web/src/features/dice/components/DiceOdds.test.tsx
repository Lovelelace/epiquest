import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { DiceOdds } from "./DiceOdds";

afterEach(cleanup);

const normal = (text: string | null) => (text ?? "").replace(/\u202f|\u00a0/g, " ");

describe("DiceOdds", () => {
  it("prompts to choose dice while the roll is empty", () => {
    render(<DiceOdds expression="" />);
    expect(screen.getByText("Choose dice to see their odds.")).toBeDefined();
  });

  it("draws one bar per total for a small roll", async () => {
    render(<DiceOdds expression="2d6" />);
    const chart = await screen.findByRole("img", { name: /from 2 to 12/ });
    expect(chart.querySelectorAll("path")).toHaveLength(11);
  });

  it("draws a curve for a big roll", async () => {
    render(<DiceOdds expression="12d6" />);
    const chart = await screen.findByRole("img", { name: /from 12 to 72/ });
    expect(chart.querySelectorAll("path").length).toBeLessThan(5);
  });

  it("gives the chance to reach a value", async () => {
    render(<DiceOdds expression="2d6" />);
    await screen.findByRole("img");
    fireEvent.change(screen.getByRole("spinbutton", { name: "Reach at least" }), {
      target: { value: "8" },
    });
    expect(normal(screen.getByText(/Chance to reach 8/).parentElement!.textContent)).toBe(
      "Chance to reach 8: 41.7%",
    );
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "13" } });
    expect(normal(screen.getByText(/Chance to reach 13/).parentElement!.textContent)).toContain(
      "0%",
    );
  });

  it("colors the bars that reach the value", async () => {
    render(<DiceOdds expression="1d4" />);
    const chart = await screen.findByRole("img");
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "3" } });
    const fills = [...chart.querySelectorAll("path")].map((bar) => bar.getAttribute("fill"));
    expect(fills).toEqual([
      "var(--color-chart-muted)",
      "var(--color-chart-muted)",
      "var(--color-gold-400)",
      "var(--color-gold-400)",
    ]);
  });

  it("gives every value in a table", async () => {
    render(<DiceOdds expression="1d4 + 1" />);
    await screen.findByRole("img");
    const details = screen.getByText("Table of values").closest("details")!;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(5);
    expect(normal(rows[1]!.textContent)).toBe("225%100%");
    expect(normal(rows[4]!.textContent)).toBe("525%25%");
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(<DiceOdds expression="2d6 + 3" />);
    await screen.findByRole("img");
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "10" } });
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
