import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { menuEntry } from "../menu-entries";
import { ComingSoon } from "./ComingSoon";

afterEach(cleanup);

describe('"Coming soon" page', () => {
  it("says what the page will do and links to its issue", () => {
    render(<ComingSoon entry={menuEntry("/encounters")} />);
    expect(screen.getByRole("heading", { level: 1, name: "Encounters" })).toBeDefined();
    expect(screen.getByText("Coming soon")).toBeDefined();
    expect(screen.getByRole("link", { name: "issue #102" }).getAttribute("href")).toBe(
      "https://github.com/Lovelelace/epiquest/issues/102",
    );
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = render(<ComingSoon entry={menuEntry("/maps")} />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
