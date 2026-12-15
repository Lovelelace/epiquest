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

describe("Main menu", () => {
  it("lists the sections and flags the upcoming ones", () => {
    render(<MainMenu />);
    const menu = screen.getByRole("navigation", { name: "Main menu" });
    expect(within(menu).getByRole("link", { name: "Dice" }).getAttribute("href")).toBe("/dice");
    expect(within(menu).getByRole("link", { name: "Bestiary" }).getAttribute("href")).toBe(
      "/bestiary",
    );
    expect(within(menu).getByRole("link", { name: "Encounters" }).getAttribute("href")).toBe(
      "/encounters",
    );
    expect(within(menu).getByRole("link", { name: /^Maps\s*\(soon\)$/ })).toBeDefined();
  });

  it("gives access to sign-in and sign-up", () => {
    render(<MainMenu />);
    const account = screen.getByRole("navigation", { name: "Account" });
    expect(
      within(account)
        .getByRole("link", { name: /Sign in/ })
        .getAttribute("href"),
    ).toBe("/sign-in");
    expect(within(account).getByRole("link", { name: /Create an account/ })).toBeDefined();
  });

  it("shows the signed-in account and lets the user sign out", async () => {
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
    const account = screen.getByRole("navigation", { name: "Account" });
    await waitFor(() => expect(within(account).getByText("Morgane")).toBeDefined());
    expect(account.textContent).toContain("Signed in as Morgane");
    expect(within(account).queryByRole("link", { name: /Sign in/ })).toBeNull();

    fireEvent.click(within(account).getByRole("button", { name: "Sign out" }));
    await waitFor(() =>
      expect(within(account).getByRole("link", { name: /Sign in/ })).toBeDefined(),
    );
    expect(calls.some((call) => call.path === "/auth/logout" && call.method === "POST")).toBe(true);
  });

  it("marks the current section, sub-pages included", () => {
    navigation.pathname = "/characters/new";
    render(<MainMenu />);
    expect(screen.getByRole("link", { name: "Characters" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("link", { name: "Dice" }).getAttribute("aria-current")).toBeNull();
    navigation.pathname = "/";
  });

  it("expands and collapses with the Menu button", () => {
    render(<MainMenu />);
    const toggle = screen.getByRole("button", { name: "Menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(toggle.getAttribute("aria-controls") ?? "")).not.toBeNull();
  });

  it("shrinks to a slim bar on a game table, with the full menu behind the Menu button", () => {
    navigation.pathname = "/campaigns/demo/gm";
    render(<MainMenu />);
    expect(screen.getByRole("link", { name: /Back to games/ }).getAttribute("href")).toBe("/games");
    const toggle = screen.getByRole("button", { name: "Menu" });
    expect(toggle.className).not.toContain("xl:hidden");
    fireEvent.click(toggle);
    expect(screen.getByRole("link", { name: "Dice" })).toBeDefined();
    navigation.pathname = "/";
  });

  it("keeps the full menu outside the tables", () => {
    render(<MainMenu />);
    expect(screen.queryByRole("link", { name: /Back to games/ })).toBeNull();
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = render(<MainMenu />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
