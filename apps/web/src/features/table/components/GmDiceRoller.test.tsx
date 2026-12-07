import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS } from "@epiquest/schemas";
import { gmState } from "../test-fixtures";
import { GmDiceRoller } from "./GmDiceRoller";

// jsdom ne dessine pas en 3D : le plateau s'efface et le résultat s'affiche directement.
vi.mock("@/features/dice/tray/webgl", () => ({
  supportsWebGL: () => false,
  prefersReducedMotion: () => true,
}));

afterEach(cleanup);

const publicRoll = gmState.rolls[0]!;

describe("GmDiceRoller", () => {
  it("lance un jet public par la table et montre son résultat", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: publicRoll });
    render(<GmDiceRoller campaignId={gmState.campaignId} send={send} />);
    expect(screen.getByRole("radio", { name: /Public/ })).toHaveProperty("checked", true);
    fireEvent.click(screen.getByRole("button", { name: "Lancer les dés" }));
    expect(await screen.findByText(`Total : ${publicRoll.total}`)).toBeDefined();
    expect(send).toHaveBeenCalledWith(
      TABLE_EVENTS.roll,
      expect.objectContaining({ visibility: "public" }),
    );
  });

  it("lance un jet secret quand le MJ le choisit", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: gmState.rolls[1] });
    render(<GmDiceRoller campaignId={gmState.campaignId} send={send} />);
    fireEvent.click(screen.getByRole("radio", { name: /Secret/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lancer les dés" }));
    await screen.findByText(/Total :/);
    expect(send).toHaveBeenCalledWith(
      TABLE_EVENTS.roll,
      expect.objectContaining({ visibility: "gm" }),
    );
  });

  it("montre le message du serveur quand il refuse le jet", async () => {
    const send = vi.fn().mockResolvedValue({
      ok: false,
      error: { code: "NOT_JOINED", message: "Rejoignez d'abord la table de cette campagne." },
    });
    render(<GmDiceRoller campaignId={gmState.campaignId} send={send} />);
    fireEvent.click(screen.getByRole("button", { name: "Lancer les dés" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Rejoignez d'abord la table de cette campagne.",
    );
  });

  it("ne présente aucune violation d'accessibilité détectable", async () => {
    const { container } = render(<GmDiceRoller campaignId={gmState.campaignId} send={vi.fn()} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
