import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import HomePage from "./page";

afterEach(cleanup);

describe("Home page", () => {
  it("shows the main heading", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: "EpiQuest" })).toBeDefined();
  });

  it("links to every section of the product", () => {
    render(<HomePage />);
    expect(screen.getByRole("link", { name: "Games" }).getAttribute("href")).toBe("/games");
    expect(screen.getByRole("link", { name: "Bestiary" }).getAttribute("href")).toBe("/bestiary");
    expect(screen.getByRole("link", { name: "Create an account" })).toBeDefined();
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = render(<HomePage />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
