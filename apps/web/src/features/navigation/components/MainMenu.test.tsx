import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MainMenu } from "./MainMenu";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

afterEach(cleanup);

describe("Menu principal", () => {
  it("liste les sections et signale celles à venir", () => {
    render(<MainMenu />);
    const menu = screen.getByRole("navigation", { name: "Menu principal" });
    expect(within(menu).getByRole("link", { name: "Dés" }).getAttribute("href")).toBe("/des");
    expect(within(menu).getByRole("link", { name: /^Bestiaire\s*\(bientôt\)$/ })).toBeDefined();
  });

  it("donne accès à la connexion et à l'inscription", () => {
    render(<MainMenu />);
    const account = screen.getByRole("navigation", { name: "Compte" });
    expect(
      within(account)
        .getByRole("link", { name: /Se connecter/ })
        .getAttribute("href"),
    ).toBe("/connexion");
    expect(within(account).getByRole("link", { name: /Créer un compte/ })).toBeDefined();
  });

  it("marque la section courante, sous-pages comprises", () => {
    navigation.pathname = "/personnages/nouveau";
    render(<MainMenu />);
    expect(screen.getByRole("link", { name: "Personnages" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("link", { name: "Dés" }).getAttribute("aria-current")).toBeNull();
    navigation.pathname = "/";
  });

  it("se déplie et se replie avec le bouton Menu", () => {
    render(<MainMenu />);
    const toggle = screen.getByRole("button", { name: "Menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(toggle.getAttribute("aria-controls") ?? "")).not.toBeNull();
  });

  it("ne présente aucune violation d'accessibilité détectable automatiquement", async () => {
    const { container } = render(<MainMenu />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
