import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { menuEntry } from "../menu-entries";
import { ComingSoon } from "./ComingSoon";

afterEach(cleanup);

describe("Page « bientôt disponible »", () => {
  it("dit ce que fera la page et renvoie vers son issue", () => {
    render(<ComingSoon entry={menuEntry("/combat")} />);
    expect(screen.getByRole("heading", { level: 1, name: "Combat" })).toBeDefined();
    expect(screen.getByText("Bientôt disponible")).toBeDefined();
    expect(screen.getByRole("link", { name: "l'issue #104" }).getAttribute("href")).toBe(
      "https://github.com/Lovelelace/epiquest/issues/104",
    );
  });

  it("ne présente aucune violation d'accessibilité détectable automatiquement", async () => {
    const { container } = render(<ComingSoon entry={menuEntry("/bestiaire")} />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
