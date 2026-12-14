import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DEMO_CAMPAIGN_ID } from "@/features/table";
import CampaignsPage from "./page";

afterEach(cleanup);

describe("Games page", () => {
  it("opens the demo table in the GM view and the player view", () => {
    render(<CampaignsPage />);
    expect(
      screen.getByRole("link", { name: "Open the table (GM view)" }).getAttribute("href"),
    ).toBe(`/campaigns/${DEMO_CAMPAIGN_ID}/gm`);
    expect(screen.getByRole("link", { name: "Open the player view" }).getAttribute("href")).toBe(
      `/campaigns/${DEMO_CAMPAIGN_ID}/players`,
    );
    expect(screen.getByRole("link", { name: "Create a game" }).getAttribute("href")).toBe(
      "/games/new",
    );
  });
});
