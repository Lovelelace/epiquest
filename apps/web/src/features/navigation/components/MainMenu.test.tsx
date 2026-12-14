import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountProvider } from "@/features/account";
import { mockFetch, TEST_ACCOUNT } from "@/features/account/test-fetch";
import { MainMenu } from "./MainMenu";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

  it("affiche le compte connecté et permet de se déconnecter", async () => {
    let isSignedIn = true;
    const calls = mockFetch((path) => {
      if (path === "/auth/logout") {
        isSignedIn = false;
        return { status: 204 };
      }
      return isSignedIn ? { status: 200, body: TEST_ACCOUNT } : { status: 401 };
    });
    render(
      <AccountProvider>
        <MainMenu />
      </AccountProvider>,
    );
    const account = screen.getByRole("navigation", { name: "Compte" });
    await waitFor(() => expect(within(account).getByText("Morgane")).toBeDefined());
    expect(account.textContent).toContain("Connecté en tant que Morgane");
    expect(within(account).queryByRole("link", { name: /Se connecter/ })).toBeNull();

    fireEvent.click(within(account).getByRole("button", { name: "Se déconnecter" }));
    await waitFor(() =>
      expect(within(account).getByRole("link", { name: /Se connecter/ })).toBeDefined(),
    );
    expect(calls.some((call) => call.path === "/auth/logout" && call.method === "POST")).toBe(true);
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
