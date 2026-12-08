import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { gmState } from "../test-fixtures";
import { GmTable } from "./GmTable";

vi.mock("@/features/dice/tray/webgl", () => ({
  supportsWebGL: () => false,
  prefersReducedMotion: () => true,
}));

afterEach(cleanup);

const PLAYERS_HREF = "/campagnes/x/joueurs?utilisateur=demo-gm";
const send = (): Promise<TableAck> => Promise.resolve({ ok: true });

const renderGm = () =>
  render(
    <GmTable
      state={gmState}
      status="connected"
      refusal={null}
      playersViewHref={PLAYERS_HREF}
      send={send}
    />,
  );

describe("GmTable", () => {
  it("ouvre la vue joueurs dans une seconde fenêtre, annoncée dans le libellé", () => {
    renderGm();
    const link = screen.getByRole("link", { name: "Ouvrir la vue joueurs (nouvelle fenêtre)" });
    expect(link.getAttribute("href")).toBe(PLAYERS_HREF);
    expect(link.getAttribute("target")).toBe("epiquest-vue-joueurs");
  });

  it("montre au MJ les jetons cachés et leurs notes", () => {
    renderGm();
    expect(screen.getByRole("row", { name: /Chef gobelin/ }).textContent).toContain("Non (caché)");
    expect(screen.getByText("Embusqué derrière les ruines.")).toBeDefined();
  });

  it("en mode murs, un clic sur une case pose le mur du côté cliqué et l'annonce", async () => {
    const sendSpy = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
      Promise.resolve({ ok: true }),
    );
    render(
      <GmTable
        state={gmState}
        status="connected"
        refusal={null}
        playersViewHref={PLAYERS_HREF}
        send={sendSpy}
      />,
    );
    fireEvent.click(screen.getByLabelText("Pose ou retire le mur du côté le plus proche"));
    // jsdom ne mesure pas les cases : le côté retenu est le haut.
    fireEvent.click(screen.getByTestId("cell-1-1"));
    await waitFor(() => expect(sendSpy).toHaveBeenCalled());
    expect(sendSpy).toHaveBeenCalledWith(TABLE_EVENTS.setWalls, {
      campaignId: gmState.campaignId,
      walls: [{ orientation: "horizontal", column: 1, row: 1 }],
      isPresent: true,
    });
    await waitFor(() =>
      expect(screen.getByText("Mur posé entre les lignes 1 et 2, colonne 2.")).toBeDefined(),
    );
  });

  it("en mode murs, refuse le pourtour de la carte sans rien envoyer", () => {
    const sendSpy = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>();
    render(
      <GmTable
        state={gmState}
        status="connected"
        refusal={null}
        playersViewHref={PLAYERS_HREF}
        send={sendSpy}
      />,
    );
    fireEvent.click(screen.getByLabelText("Pose ou retire le mur du côté le plus proche"));
    fireEvent.click(screen.getByTestId("cell-0-0"));
    expect(sendSpy).not.toHaveBeenCalled();
    expect(screen.getByText(/pourtour de la carte est déjà fermé/)).toBeDefined();
  });

  it("donne la liste des murs en texte", () => {
    renderGm();
    expect(screen.getByText("Murs (1)")).toBeDefined();
    expect(screen.getByText("Mur entre les colonnes 1 et 2, ligne 1")).toBeDefined();
  });

  it("signale les jets secrets autrement que par la couleur", () => {
    renderGm();
    expect(screen.getByText("[Secret]")).toBeDefined();
  });

  it("propose le lanceur de dés au MJ", () => {
    renderGm();
    expect(screen.getByRole("heading", { name: "Lancer les dés" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Lancer les dés" })).toBeDefined();
  });

  it("affiche le refus du serveur", () => {
    render(
      <GmTable
        state={null}
        status="refused"
        refusal="Cette action est réservée au MJ."
        playersViewHref={PLAYERS_HREF}
        send={send}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("Cette action est réservée au MJ.");
  });

  it("ne présente aucune violation d'accessibilité détectable automatiquement", async () => {
    const { container } = renderGm();
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
