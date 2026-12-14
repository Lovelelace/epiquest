import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DEMO_CAMPAIGN_ID } from "@/features/table";
import CampaignsPage from "./page";

afterEach(cleanup);

describe("Page des parties", () => {
  it("ouvre la table de démonstration côté MJ et côté joueurs", () => {
    render(<CampaignsPage />);
    expect(
      screen.getByRole("link", { name: "Ouvrir la table (vue MJ)" }).getAttribute("href"),
    ).toBe(`/campagnes/${DEMO_CAMPAIGN_ID}/mj`);
    expect(screen.getByRole("link", { name: "Ouvrir la vue joueurs" }).getAttribute("href")).toBe(
      `/campagnes/${DEMO_CAMPAIGN_ID}/joueurs`,
    );
    expect(screen.getByRole("link", { name: "Créer une partie" }).getAttribute("href")).toBe(
      "/parties/nouvelle",
    );
  });
});
