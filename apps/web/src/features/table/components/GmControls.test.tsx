import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gmState } from "../test-fixtures";
import { GmMapControls, GmTokenControls, rectangle } from "./GmControls";

afterEach(cleanup);

function renderControls(
  reply: TableAck = { ok: true },
  Controls: typeof GmTokenControls = GmTokenControls,
) {
  const send = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve(reply),
  );
  const view = render(<Controls state={gmState} send={send} />);
  return { send, ...view };
}

const LYRA = gmState.tokens[0]!;

describe("GmTokenControls and GmMapControls", () => {
  it("moves the selected token with the arrow keys", async () => {
    const { send } = renderControls();
    fireEvent.keyDown(screen.getByRole("button", { name: "Right" }), { key: "ArrowRight" });
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.moveToken, {
      campaignId: gmState.campaignId,
      tokenId: LYRA.id,
      position: { column: 1, row: 0 },
    });
  });

  it("reveals a rectangular area entered from the keyboard", async () => {
    const { send } = renderControls({ ok: true }, GmMapControls);
    fireEvent.change(screen.getByLabelText("To column"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("To row"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Reveal area" }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setFog, {
      campaignId: gmState.campaignId,
      cells: [
        { column: 0, row: 0 },
        { column: 1, row: 0 },
      ],
      isRevealed: true,
    });
  });

  it("places walls on one side of each cell of an area entered from the keyboard", async () => {
    const { send } = renderControls({ ok: true }, GmMapControls);
    fireEvent.change(screen.getByLabelText("End row"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Cell side"), { target: { value: "east" } });
    fireEvent.click(screen.getByRole("button", { name: "Place walls" }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setWalls, {
      campaignId: gmState.campaignId,
      walls: [
        { orientation: "vertical", column: 1, row: 0 },
        { orientation: "vertical", column: 1, row: 1 },
      ],
      isPresent: true,
    });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("2 walls placed."));
  });

  it("places closed doors from the keyboard", async () => {
    const { send } = renderControls({ ok: true }, GmMapControls);
    fireEvent.change(screen.getByLabelText("Cell side"), { target: { value: "south" } });
    fireEvent.click(screen.getByRole("button", { name: "Place closed doors" }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setWalls, {
      campaignId: gmState.campaignId,
      walls: [{ orientation: "horizontal", column: 0, row: 1, door: { isOpen: false } }],
      isPresent: true,
    });
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe("1 closed door placed."),
    );
  });

  it("turns the fog automatic from the keyboard and says what it does", async () => {
    const { send } = renderControls({ ok: true }, GmMapControls);
    const automatic = screen.getByRole("radio", { name: /Automatic/ });
    expect(screen.getByRole("radio", { name: /By hand/ })).toHaveProperty("checked", true);
    fireEvent.click(automatic);
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setFogMode, {
      campaignId: gmState.campaignId,
      mode: "automatic",
    });
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe(
        "Automatic fog: what the characters see is revealed.",
      ),
    );
  });

  it("sends nothing for walls on the outer edge of the map, and says so", () => {
    const { send } = renderControls({ ok: true }, GmMapControls);
    fireEvent.change(screen.getByLabelText("Cell side"), { target: { value: "west" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove walls" }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("outer edge of the map");
  });

  it("sends the new HP of the selected token", async () => {
    const { send } = renderControls();
    fireEvent.change(screen.getByLabelText("Current HP (maximum 12)"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply HP" }));
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setHitPoints, {
      campaignId: gmState.campaignId,
      tokenId: LYRA.id,
      current: 4,
    });
  });

  it("announces the server's refusal", async () => {
    renderControls({
      ok: false,
      error: { code: "OUT_OF_MAP", message: "This cell is outside the map." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Up" }));
    expect(await screen.findByText("Refused: This cell is outside the map.")).toBeDefined();
  });

  it.each([GmTokenControls, GmMapControls])(
    "%o has no automatically detectable accessibility violations",
    async (Controls) => {
      const { container } = renderControls({ ok: true }, Controls);
      const results = await axe.run(container);
      expect(results.violations).toEqual([]);
    },
  );
});

describe("rectangle", () => {
  it("covers every cell between two corners given in any order", () => {
    expect(rectangle({ column: 1, row: 1 }, { column: 0, row: 0 })).toEqual([
      { column: 0, row: 0 },
      { column: 1, row: 0 },
      { column: 0, row: 1 },
      { column: 1, row: 1 },
    ]);
  });
});
