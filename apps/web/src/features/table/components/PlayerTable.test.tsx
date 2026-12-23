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

  it("tells players whether a door is open, without letting them open it", () => {
    const door = { orientation: "vertical", column: 2, row: 0, door: { isOpen: false } } as const;
    render(
      <PlayerTable
        view={{ ...playerView, map: { ...playerView.map, walls: [door] } }}
        status="connected"
        refusal={null}
        announcements={[]}
        send={vi.fn()}
      />,
    );
    expect(screen.getByText("Closed door between columns 2 and 3, row 1")).toBeDefined();
    expect(screen.queryByRole("button", { name: /the door/ })).toBeNull();
  });

  it("offers no control that changes the game besides the chat, pings and the dice roller", () => {
    renderView();
    fireEvent.click(screen.getByRole("button", { name: "Open the dice tray" }));
    const rolls = [
      screen.getByRole("form", { name: "Chat" }),
      screen.getByRole("form", { name: "Point at a cell", hidden: true }),
      screen.getByRole("region", { name: "Roll the dice" }),
      screen.getByRole("region", { name: "Dice tray" }),
    ];
    // The panel toggle, the tabs, the rules lookup and the ruler only change what the player sees.
    const layout = [
      screen.getByRole("button", { name: "Hide the panel" }),
      ...screen.getAllByRole("tab"),
    ];
    const ownScreen = [
      screen.getByRole("search", { name: "Search the rules", hidden: true }),
      screen.getByRole("form", { name: "Measure a distance", hidden: true }),
    ];
    for (const role of [
      "button",
      "textbox",
      "combobox",
      "checkbox",
      "radio",
      "spinbutton",
    ] as const) {
      for (const control of screen.queryAllByRole(role)) {
        if (layout.includes(control)) continue;
        expect([...rolls, ...ownScreen].some((region) => region.contains(control))).toBe(true);
      }
    }
  });

  it("measures a distance between two clicked cells, on the player's screen only", () => {
    const send = vi.fn();
    renderView(send);
    fireEvent.click(screen.getByTestId("cell-0-0"));
    expect(screen.getByText("Measuring from column 1, row 1: click the end cell.")).toBeDefined();
    fireEvent.click(screen.getByTestId("cell-3-2"));
    expect(
      screen.getByText("3 cells: 15 feet (4.5 m), from column 1, row 1 to column 4, row 3."),
    ).toBeDefined();
    expect(screen.getByTestId("ruler")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Clear the measure" }));
    expect(screen.queryByTestId("ruler")).toBeNull();
    expect(send).not.toHaveBeenCalled();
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

  describe("walking one's own token", () => {
    const lyra = { ...playerView.tokens[0]!, isMine: true, movement: { speed: 30, left: 10 } };
    const everyCell = Array.from(
      { length: playerView.map.columns * playerView.map.rows },
      (_, i) => ({
        column: i % playerView.map.columns,
        row: Math.floor(i / playerView.map.columns),
      }),
    );
    const myView = {
      ...playerView,
      tokens: [lyra, ...playerView.tokens.slice(1)],
      revealedCells: everyCell,
      playersMoveTokens: true,
    };
    const renderMine = (send = vi.fn(() => Promise.resolve<TableAck>({ ok: true }))) => {
      render(
        <PlayerTable
          view={myView}
          status="connected"
          refusal={null}
          announcements={[]}
          send={send}
        />,
      );
      return send;
    };

    it("highlights where the token can go, around the walls, and walks it there", async () => {
      const send = renderMine();
      fireEvent.click(screen.getByTestId("cell-0-0"));
      expect(screen.getByTestId("cell-0-2").dataset.reachable).toBe("true");
      // The wall east of the token: the cell behind it is three steps away.
      expect(screen.getByTestId("cell-1-0").dataset.reachable).toBeUndefined();
      fireEvent.click(screen.getByTestId("cell-0-2"));
      expect(send).toHaveBeenCalledWith(TABLE_EVENTS.moveOwnToken, {
        campaignId: myView.campaignId,
        tokenId: lyra.id,
        position: { column: 0, row: 2 },
      });
      expect(await screen.findByText("Lyra walked to column 1, row 3.")).toBeDefined();
    });

    it("does not offer the fog, nor a move to a token that cannot move", () => {
      const send = vi.fn(() => Promise.resolve<TableAck>({ ok: true }));
      const { rerender } = render(
        <PlayerTable
          view={{
            ...myView,
            revealedCells: [
              { column: 0, row: 0 },
              { column: 0, row: 1 },
            ],
          }}
          status="connected"
          refusal={null}
          announcements={[]}
          send={send}
        />,
      );
      fireEvent.click(screen.getByTestId("cell-0-0"));
      expect(screen.getByTestId("cell-0-1").dataset.reachable).toBe("true");
      expect(screen.getByTestId("cell-0-2").dataset.reachable).toBeUndefined();
      const grappled = { ...lyra, conditions: ["grappled" as const] };
      rerender(
        <PlayerTable
          view={{ ...myView, tokens: [grappled, ...myView.tokens.slice(1)] }}
          status="connected"
          refusal={null}
          announcements={[]}
          send={send}
        />,
      );
      expect(screen.getAllByText("Lyra cannot move: grappled.").length).toBeGreaterThan(0);
      expect(screen.getByTestId("cell-0-1").dataset.reachable).toBeUndefined();
    });

    it("keeps measuring with a click anywhere else", () => {
      const send = renderMine();
      fireEvent.click(screen.getByTestId("cell-3-2"));
      expect(screen.getByText("Measuring from column 4, row 3: click the end cell.")).toBeDefined();
      expect(send).not.toHaveBeenCalled();
    });

    it("walks from the keyboard, and says the movement left", async () => {
      const send = renderMine();
      expect(screen.getByText("Movement left: 3 m (10 ft) of 9 m (30 ft).")).toBeDefined();
      fireEvent.click(screen.getByRole("button", { name: "Move" }));
      fireEvent.keyDown(screen.getByRole("group", { name: /Walk Lyra one cell/ }), {
        key: "ArrowDown",
      });
      expect(send).toHaveBeenCalledWith(TABLE_EVENTS.moveOwnToken, {
        campaignId: myView.campaignId,
        tokenId: lyra.id,
        position: { column: 0, row: 1 },
      });
      await screen.findByText("Lyra walked to column 1, row 2.");
      const results = await axe.run(document.body);
      expect(results.violations).toEqual([]);
    });

    it("says when the game keeps moves to the GM", () => {
      render(
        <PlayerTable
          view={{ ...myView, playersMoveTokens: false }}
          status="connected"
          refusal={null}
          announcements={[]}
          send={vi.fn()}
        />,
      );
      expect(screen.getByText("In this game, only the GM moves the tokens.")).toBeDefined();
      fireEvent.click(screen.getByTestId("cell-0-0"));
      expect(screen.getByTestId("cell-0-1").dataset.reachable).toBeUndefined();
    });
  });
});
