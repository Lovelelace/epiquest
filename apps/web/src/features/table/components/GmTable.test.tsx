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

const PLAYERS_HREF = "/campaigns/x/players?user=demo-gm";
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
  it("opens the player view in a second window, announced in the label", () => {
    renderGm();
    const link = screen.getByRole("link", { name: "Open the player view (new window)" });
    expect(link.getAttribute("href")).toBe(PLAYERS_HREF);
    expect(link.getAttribute("target")).toBe("epiquest-player-view");
  });

  it("shows the GM hidden tokens and their notes", () => {
    renderGm();
    expect(screen.getByRole("row", { name: /Goblin Boss/ }).textContent).toContain("No (hidden)");
    expect(screen.getByText("Lying in ambush behind the ruins.")).toBeDefined();
  });

  it("in walls mode, clicking a cell places the wall on the clicked side and announces it", async () => {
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
    fireEvent.click(screen.getByLabelText("Places or removes the wall on the nearest side"));
    // jsdom does not measure cells: the chosen side is the top.
    fireEvent.click(screen.getByTestId("cell-1-1"));
    await waitFor(() => expect(sendSpy).toHaveBeenCalled());
    expect(sendSpy).toHaveBeenCalledWith(TABLE_EVENTS.setWalls, {
      campaignId: gmState.campaignId,
      walls: [{ orientation: "horizontal", column: 1, row: 1 }],
      isPresent: true,
    });
    await waitFor(() =>
      expect(screen.getByText("Wall placed between rows 1 and 2, column 2.")).toBeDefined(),
    );
  });

  it("in walls mode, refuses the outer edge of the map without sending anything", () => {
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
    fireEvent.click(screen.getByLabelText("Places or removes the wall on the nearest side"));
    fireEvent.click(screen.getByTestId("cell-0-0"));
    expect(sendSpy).not.toHaveBeenCalled();
    expect(screen.getByText(/outer edge of the map is already closed/)).toBeDefined();
  });

  it("lists the walls as text", () => {
    renderGm();
    expect(screen.getByText("Walls (1)")).toBeDefined();
    expect(screen.getByText("Wall between columns 1 and 2, row 1")).toBeDefined();
  });

  it("marks secret rolls by more than color", () => {
    renderGm();
    expect(screen.getByText("[Secret]")).toBeDefined();
  });

  it("offers the dice roller to the GM", () => {
    renderGm();
    expect(screen.getByRole("heading", { name: "Roll the dice" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Roll the dice" })).toBeDefined();
  });

  it("shows the server's refusal", () => {
    render(
      <GmTable
        state={null}
        status="refused"
        refusal="Only the GM can do this."
        playersViewHref={PLAYERS_HREF}
        send={send}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("Only the GM can do this.");
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = renderGm();
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
