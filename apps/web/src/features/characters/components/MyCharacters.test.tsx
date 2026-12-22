import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountProvider } from "@/features/account";
import { mockApi } from "../test-api";
import { TEST_CHARACTER } from "../test-character";
import { CharacterSheet } from "./CharacterSheet";
import { MyCharacters } from "./MyCharacters";
import { SheetView } from "./SheetView";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderPage = () =>
  render(
    <AccountProvider>
      <MyCharacters />
    </AccountProvider>,
  );

describe("MyCharacters", () => {
  it("lists the account's characters and links their sheets", async () => {
    mockApi();
    const { container } = renderPage();
    const link = await screen.findByRole("link", { name: "Open the sheet of Elara" });
    expect(link.getAttribute("href")).toBe(`/characters/${TEST_CHARACTER.id}`);
    expect(screen.getByText("High Elf Wizard, level 1")).toBeDefined();
    expect((await axe.run(container)).violations).toEqual([]);
  });

  it("lets a visitor create, and asks them to sign in for their list", async () => {
    mockApi({}, { signedIn: false });
    renderPage();
    expect((await screen.findByRole("link", { name: "Sign in" })).getAttribute("href")).toBe(
      "/sign-in?next=%2Fcharacters",
    );
    expect(screen.getByRole("link", { name: "Create a character" })).toBeDefined();
  });
});

describe("a sheet opened by someone else", () => {
  it("asks a visitor to sign in", async () => {
    mockApi({}, { signedIn: false });
    render(<CharacterSheet characterId={TEST_CHARACTER.id} />);
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeDefined();
  });

  it("is read-only in the game: no roll, no change", async () => {
    const { container } = render(<SheetView character={TEST_CHARACTER} />);
    expect(screen.getByText("16 (+3), save +5")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
