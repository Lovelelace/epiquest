import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_PLAYERS } from "../players";
import { gmState } from "../test-fixtures";
import { GmTokenControls } from "./GmControls";
import { GmTable } from "./GmTable";
import { GmTokenTable } from "./GmTokenTable";

vi.mock("@/features/dice/tray/webgl", () => ({
  supportsWebGL: () => false,
  prefersReducedMotion: () => true,
}));

afterEach(cleanup);

const LYRA = gmState.tokens[0]!;
const PLAYER_1 = DEMO_PLAYERS[0]!;

function sender() {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve({ ok: true }),
  );
}

describe("GM token controls: players, speed and movement", () => {
  it("gives the selected token to a player of the game", async () => {
    const send = sender();
    render(<GmTokenControls state={gmState} send={send} players={DEMO_PLAYERS} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Player" }), {
      target: { value: PLAYER_1.id },
    });
    await screen.findByText("Lyra given to Player 1.");
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setTokenOwner, {
      campaignId: gmState.campaignId,
      tokenId: LYRA.id,
      ownerId: PLAYER_1.id,
    });
  });

  it("sets the speed in metres, grants a Dash and gives movement back", async () => {
    const send = sender();
    const { container } = render(<GmTokenControls state={gmState} send={send} />);
    expect(screen.getByText("Movement left: 9 m (30 ft) of 9 m (30 ft).")).toBeDefined();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Speed (m)" }), {
      target: { value: "7.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply speed" }));
    await screen.findByText("Lyra's speed: 7.5 m (25 ft).");
    expect(send).toHaveBeenLastCalledWith(TABLE_EVENTS.setTokenSpeed, {
      campaignId: gmState.campaignId,
      tokenId: LYRA.id,
      speed: 25,
    });
    fireEvent.click(screen.getByRole("button", { name: "Dash (+9 m (30 ft))" }));
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith(TABLE_EVENTS.dash, {
        campaignId: gmState.campaignId,
        tokenId: LYRA.id,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Give Lyra its movement back" }));
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith(TABLE_EVENTS.newRound, {
        campaignId: gmState.campaignId,
        tokenId: LYRA.id,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "New round (everyone's movement back)" }));
    await waitFor(() =>
      expect(send).toHaveBeenLastCalledWith(TABLE_EVENTS.newRound, {
        campaignId: gmState.campaignId,
      }),
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });

  it("lists each token's player and movement left", () => {
    const tokens = [{ ...LYRA, ownerId: PLAYER_1.id, movementUsed: 10 }];
    render(<GmTokenTable tokens={tokens} players={DEMO_PLAYERS} />);
    const row = screen.getByRole("row", { name: /Lyra/ });
    expect(within(row).getByText("Player 1")).toBeDefined();
    expect(within(row).getByText("6 m (20 ft) of 9 m (30 ft)")).toBeDefined();
  });
});

describe("Token tool", () => {
  it("opens the form on the clicked cell and adds the token for a player", async () => {
    const send = sender();
    render(
      <GmTable
        state={gmState}
        status="connected"
        refusal={null}
        playersViewHref="/players"
        send={send}
        players={DEMO_PLAYERS}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: /Token/ }));
    fireEvent.click(screen.getByTestId("cell-2-1"));
    const form = await screen.findByRole("form", { name: "Add a token" });
    expect(within(form).getByRole("spinbutton", { name: "Column" })).toHaveProperty("value", "3");
    fireEvent.change(within(form).getByRole("textbox", { name: "Name" }), {
      target: { value: "Owl familiar" },
    });
    fireEvent.change(within(form).getByRole("combobox", { name: "Kind" }), {
      target: { value: "creature" },
    });
    fireEvent.change(within(form).getByRole("combobox", { name: "Player" }), {
      target: { value: PLAYER_1.id },
    });
    fireEvent.change(within(form).getByRole("spinbutton", { name: /Maximum HP/ }), {
      target: { value: "1" },
    });
    fireEvent.change(within(form).getByRole("spinbutton", { name: /Speed/ }), {
      target: { value: "1.5" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Add the token" }));
    await screen.findByText(
      "Owl familiar placed on the map, 1.5 m (5 ft) of speed, given to Player 1.",
    );
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.addTokens, {
      campaignId: gmState.campaignId,
      tokens: [
        {
          name: "Owl familiar",
          kind: "creature",
          position: { column: 2, row: 1 },
          isVisibleToPlayers: true,
          hitPoints: { current: 1, maximum: 1 },
          speed: 5,
          ownerId: PLAYER_1.id,
        },
      ],
    });
  });
});
