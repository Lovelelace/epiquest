import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import type { MenuEntry } from "../menu-entries";
import { ComingSoon } from "./ComingSoon";

afterEach(cleanup);

const newGame: MenuEntry = {
  label: "Create a game",
  href: "/games/new",
  summary: "Create a campaign, invite players by link or code, and add their characters.",
  isAvailable: false,
  issue: 96,
};

describe('"Coming soon" page', () => {
  it("says what the page will do and links to its issue", () => {
    render(<ComingSoon entry={newGame} />);
    expect(screen.getByRole("heading", { level: 1, name: "Create a game" })).toBeDefined();
    expect(screen.getByText("Coming soon")).toBeDefined();
    expect(screen.getByRole("link", { name: "issue #96" }).getAttribute("href")).toBe(
      "https://github.com/Lovelelace/epiquest/issues/96",
    );
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = render(<ComingSoon entry={newGame} />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
