import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { afterEach, describe, expect, it, vi } from "vitest";
import { playerView } from "../test-fixtures";
import { PlayerTable } from "./PlayerTable";

// jsdom does not render 3D: the tray steps aside and the result is shown directly.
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
      announcements={["Lyra moves."]}
      send={send}
    />,
  );

describe("PlayerTable", () => {
  it("gives players the list of walls they can see", () => {
    renderView();
    expect(screen.getByText("Wall between columns 1 and 2, row 1")).toBeDefined();
  });

  it("offers only the dice roller: no other control changes the game", () => {
    renderView();
    fireEvent.click(screen.getByRole("button", { name: "Open the dice tray" }));
    const rolls = [
      screen.getByRole("region", { name: "Roll the dice" }),
      screen.getByRole("region", { name: "Dice tray" }),
    ];
    // The panel toggle and the tabs only change what the player sees.
    const layout = [
      screen.getByRole("button", { name: "Hide the panel" }),
      ...screen.getAllByRole("tab"),
    ];
    for (const role of ["button", "textbox", "combobox", "checkbox", "spinbutton"] as const) {
      for (const control of screen.queryAllByRole(role)) {
        if (layout.includes(control)) continue;
        expect(rolls.some((region) => region.contains(control))).toBe(true);
      }
    }
  });

  it("makes a public roll through the table and shows its result", async () => {
    const roll = { ...playerView.rolls[0]!, visibility: "public" as const };
    const send = vi.fn().mockResolvedValue({ ok: true, roll });
    renderView(send);
    fireEvent.click(screen.getByRole("button", { name: "Open the dice tray" }));
    fireEvent.click(screen.getByRole("button", { name: "Roll the dice" }));
    expect(await screen.findByText(`Total: ${roll.total}`)).toBeDefined();
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.playerRoll, {
      campaignId: playerView.campaignId,
      label: "Dice roll",
      expression: "1d20",
    });
  });

  it("lists visible tokens with their position and health", () => {
    renderView();
    fireEvent.click(screen.getByRole("tab", { name: "Tokens" }));
    const goblin = screen.getByRole("row", { name: /Goblin Scout/ });
    expect(within(goblin).getByText("column 2, row 2")).toBeDefined();
    expect(within(goblin).getByText("Bloodied")).toBeDefined();
    expect(within(screen.getByRole("row", { name: /Lyra/ })).getByText("9 / 12 HP")).toBeDefined();
  });

  it("shows public rolls with who made them", () => {
    renderView();
    expect(screen.getByText("Lyra's attack")).toBeDefined();
    expect(screen.getByText("Player 1")).toBeDefined();
  });

  it("puts announcements in a polite aria-live region", () => {
    const { container } = renderView();
    const live = container.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toContain("Lyra moves.");
  });

  it("shows the connection status as text", () => {
    render(
      <PlayerTable
        view={null}
        status="reconnecting"
        refusal={null}
        announcements={[]}
        send={vi.fn()}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("reconnecting");
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = renderView();
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
