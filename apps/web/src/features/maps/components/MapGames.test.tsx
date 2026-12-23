import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MapGames } from "./MapGames";

afterEach(cleanup);

describe("MapGames", () => {
  it("offers the demo campaign and asks to sign in for real games", () => {
    render(<MapGames />);
    expect(
      screen.getByRole("link", { name: "Maps of the demo campaign" }).getAttribute("href"),
    ).toBe("/campaigns/5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c/maps?user=demo-gm");
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe(
      "/sign-in?next=%2Fmaps",
    );
  });
});
