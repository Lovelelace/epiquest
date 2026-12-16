import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { playerView } from "../test-fixtures";
import { PingPanel } from "./PingPanel";
import { PlayerTable } from "./PlayerTable";

afterEach(cleanup);

const ping = {
  id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5ef",
  position: { column: 2, row: 1 },
  author: { id: "demo-gm", name: "GM" },
};

function spy(reply: TableAck = { ok: true }) {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve(reply),
  );
}

describe("pings", () => {
  it("pings with Shift+click and keeps a plain click for the ruler", () => {
    const send = spy();
    render(
      <PlayerTable
        view={playerView}
        status="connected"
        refusal={null}
        announcements={[]}
        send={send}
      />,
    );
    fireEvent.click(screen.getByTestId("cell-2-1"), { shiftKey: true });
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.ping, {
      campaignId: playerView.campaignId,
      position: { column: 2, row: 1 },
    });
    fireEvent.click(screen.getByTestId("cell-0-0"));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("shows a ping on the map and reads it out", () => {
    render(
      <PlayerTable
        view={playerView}
        status="connected"
        refusal={null}
        announcements={[]}
        send={spy()}
        pings={[ping]}
      />,
    );
    expect(screen.getByTestId(`ping-${ping.id}`).textContent).toBe("GM");
    expect(screen.getByText("GM points at column 3, row 2.")).toBeDefined();
  });

  it("points at a cell with the keyboard and explains a refusal", async () => {
    const send = spy({
      ok: false,
      error: { code: "TOO_FAST", message: "Wait a moment before pointing again." },
    });
    render(
      <PingPanel campaignId={playerView.campaignId} map={playerView.map} pings={[]} send={send} />,
    );
    fireEvent.change(screen.getByRole("spinbutton", { name: "Column", hidden: true }), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ping", hidden: true }));
    expect(send.mock.calls[0]?.[1]).toEqual({
      campaignId: playerView.campaignId,
      position: { column: 3, row: 0 },
    });
    expect(
      await screen.findByText("Not shown: Wait a moment before pointing again."),
    ).toBeDefined();
  });
});
