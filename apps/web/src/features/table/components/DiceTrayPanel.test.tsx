import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { gmState } from "../test-fixtures";
import { GmTable } from "./GmTable";

// jsdom does not render 3D: the tray steps aside and the result is shown directly.
vi.mock("@/features/dice/tray/webgl", () => ({
  supportsWebGL: () => false,
  prefersReducedMotion: () => true,
}));

afterEach(cleanup);

const publicRoll = gmState.rolls[0]!;

function renderGm(send: (event: string, payload: unknown) => Promise<TableAck>) {
  render(
    <GmTable
      state={gmState}
      status="connected"
      refusal={null}
      playersViewHref="/campaigns/x/players"
      send={send}
    />,
  );
}

function openTray(): HTMLElement {
  fireEvent.click(screen.getByRole("button", { name: "Open the dice tray" }));
  return screen.getByRole("region", { name: "Dice tray" });
}

describe("Dice tray over the map", () => {
  it("opens over the map, moves focus to its title and says who sees the roll", () => {
    renderGm(vi.fn());
    const tray = openTray();
    expect(document.activeElement).toBe(within(tray).getByRole("heading", { name: "Dice tray" }));
    expect(tray.textContent).toContain("Public: players see the result");
    expect(
      screen.getByRole("button", { name: "Close the dice tray" }).getAttribute("aria-expanded"),
    ).toBe("true");
  });

  it("makes a public roll through the table and shows its result", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: publicRoll });
    renderGm(send);
    expect(screen.getByRole("radio", { name: /Public/ })).toHaveProperty("checked", true);
    const tray = openTray();
    fireEvent.click(within(tray).getByRole("button", { name: "Roll the dice" }));
    expect(await within(tray).findByText(`Total: ${publicRoll.total}`)).toBeDefined();
    expect(send).toHaveBeenCalledWith(
      TABLE_EVENTS.roll,
      expect.objectContaining({ campaignId: gmState.campaignId, visibility: "public" }),
    );
  });

  it("makes a secret roll when the GM chooses it", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: gmState.rolls[1] });
    renderGm(send);
    fireEvent.click(screen.getByRole("radio", { name: /Secret/ }));
    const tray = openTray();
    expect(tray.textContent).toContain("Secret: GM only");
    fireEvent.click(within(tray).getByRole("button", { name: "Roll the dice" }));
    await within(tray).findByText(/Total:/);
    expect(send).toHaveBeenCalledWith(
      TABLE_EVENTS.roll,
      expect.objectContaining({ visibility: "gm" }),
    );
  });

  it("shows the server's message when it refuses the roll", async () => {
    const send = vi.fn().mockResolvedValue({
      ok: false,
      error: { code: "NOT_JOINED", message: "Join this campaign's table first." },
    });
    renderGm(send);
    const tray = openTray();
    fireEvent.click(within(tray).getByRole("button", { name: "Roll the dice" }));
    expect((await within(tray).findByRole("alert")).textContent).toBe(
      "Join this campaign's table first.",
    );
  });

  it("closes with Escape and gives focus back to the button that opened it", async () => {
    renderGm(vi.fn());
    const tray = openTray();
    fireEvent.keyDown(within(tray).getByRole("heading", { name: "Dice tray" }), {
      key: "Escape",
    });
    await waitFor(() => expect(screen.queryByRole("region", { name: "Dice tray" })).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open the dice tray" }));
  });

  it("closes with its Close button", () => {
    renderGm(vi.fn());
    const tray = openTray();
    fireEvent.click(within(tray).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region", { name: "Dice tray" })).toBeNull();
  });

  it("has no detectable accessibility violations when open", async () => {
    renderGm(vi.fn());
    openTray();
    expect((await axe.run(document.body)).violations).toEqual([]);
  });
});
