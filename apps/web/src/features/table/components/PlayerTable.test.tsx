import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { afterEach, describe, expect, it, vi } from "vitest";
import { playerView } from "../test-fixtures";
import { PlayerTable } from "./PlayerTable";

// jsdom ne dessine pas en 3D : le plateau s'efface et le résultat s'affiche directement.
vi.mock("@/features/dice/tray/webgl", () => ({
  supportsWebGL: () => false,
  prefersReducedMotion: () => true,
}));

afterEach(cleanup);

const renderView = (send: (event: string, payload: unknown) => Promise<TableAck> = vi.fn()) =>
  render(
    <PlayerTable
      view={playerView}
      status="connected"
      refusal={null}
      announcements={["Lyra se déplace."]}
      send={send}
    />,
  );

describe("PlayerTable", () => {
  it("donne aux joueurs la liste des murs qu'ils voient", () => {
    renderView();
    expect(screen.getByText("Mur entre les colonnes 1 et 2, ligne 1")).toBeDefined();
  });

  it("ne propose que le lanceur de dés : aucune autre commande ne modifie la partie", () => {
    renderView();
    const roller = screen.getByRole("region", { name: "Lancer les dés" });
    for (const role of ["button", "textbox", "combobox", "checkbox", "spinbutton"] as const) {
      for (const control of screen.queryAllByRole(role)) {
        expect(roller.contains(control)).toBe(true);
      }
    }
  });

  it("lance un jet public par la table et montre son résultat", async () => {
    const roll = { ...playerView.rolls[0]!, visibility: "public" as const };
    const send = vi.fn().mockResolvedValue({ ok: true, roll });
    renderView(send);
    fireEvent.click(screen.getByRole("button", { name: "Lancer les dés" }));
    expect(await screen.findByText(`Total : ${roll.total}`)).toBeDefined();
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.playerRoll, {
      campaignId: playerView.campaignId,
      label: "Jet de dés",
      expression: "1d20",
    });
  });

  it("donne la liste des jetons visibles avec leur position et leur santé", () => {
    renderView();
    const goblin = screen.getByRole("row", { name: /Gobelin éclaireur/ });
    expect(within(goblin).getByText("colonne 2, ligne 2")).toBeDefined();
    expect(within(goblin).getByText("En sang")).toBeDefined();
    expect(within(screen.getByRole("row", { name: /Lyra/ })).getByText("9 / 12 PV")).toBeDefined();
  });

  it("affiche les jets publics avec qui les a lancés", () => {
    renderView();
    expect(screen.getByText("Attaque de Lyra")).toBeDefined();
    expect(screen.getByText("Joueur 1")).toBeDefined();
  });

  it("place les annonces dans une zone aria-live polie", () => {
    const { container } = renderView();
    const live = container.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toContain("Lyra se déplace.");
  });

  it("affiche l'état de la connexion en texte", () => {
    render(
      <PlayerTable
        view={null}
        status="reconnecting"
        refusal={null}
        announcements={[]}
        send={vi.fn()}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("reconnexion");
  });

  it("ne présente aucune violation d'accessibilité détectable automatiquement", async () => {
    const { container } = renderView();
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
