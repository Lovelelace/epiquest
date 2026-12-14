import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS } from "@epiquest/schemas";
import { gmState } from "../test-fixtures";
import { GmDiceRoller } from "./GmDiceRoller";

// jsdom does not render 3D: the tray steps aside and the result is shown directly.
vi.mock("@/features/dice/tray/webgl", () => ({
  supportsWebGL: () => false,
  prefersReducedMotion: () => true,
}));

afterEach(cleanup);

const publicRoll = gmState.rolls[0]!;

describe("GmDiceRoller", () => {
  it("makes a public roll through the table and shows its result", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: publicRoll });
    render(<GmDiceRoller campaignId={gmState.campaignId} send={send} />);
    expect(screen.getByRole("radio", { name: /Public/ })).toHaveProperty("checked", true);
    fireEvent.click(screen.getByRole("button", { name: "Roll the dice" }));
    expect(await screen.findByText(`Total: ${publicRoll.total}`)).toBeDefined();
    expect(send).toHaveBeenCalledWith(
      TABLE_EVENTS.roll,
      expect.objectContaining({ visibility: "public" }),
    );
  });

  it("makes a secret roll when the GM chooses it", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, roll: gmState.rolls[1] });
    render(<GmDiceRoller campaignId={gmState.campaignId} send={send} />);
    fireEvent.click(screen.getByRole("radio", { name: /Secret/ }));
    fireEvent.click(screen.getByRole("button", { name: "Roll the dice" }));
    await screen.findByText(/Total:/);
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
    render(<GmDiceRoller campaignId={gmState.campaignId} send={send} />);
    fireEvent.click(screen.getByRole("button", { name: "Roll the dice" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Join this campaign's table first.",
    );
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(<GmDiceRoller campaignId={gmState.campaignId} send={vi.fn()} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
