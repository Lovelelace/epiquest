import { TABLE_EVENTS, type MapSummary } from "@epiquest/schemas";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gmState } from "../test-fixtures";
import { GmMapPicker } from "./GmMapPicker";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const crypt: MapSummary = {
  id: "7a2d2c8f-4d2b-4e66-8a1f-2b3c4d5e6f70",
  campaignId: gmState.campaignId,
  name: "Crypt",
  columns: 12,
  rows: 8,
  backgroundImageId: null,
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:00:00.000Z",
};

describe("GmMapPicker", () => {
  it("places the chosen map after the GM confirms", async () => {
    const send = vi.fn(() => Promise.resolve({ ok: true as const }));
    const confirm = vi.fn<(message: string) => boolean>(() => true);
    vi.stubGlobal("confirm", confirm);
    render(
      <GmMapPicker
        state={gmState}
        send={send}
        listMaps={() => Promise.resolve([crypt])}
        libraryHref="/maps"
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Place it on the table" }));
    expect(confirm.mock.calls[0]?.[0]).toContain("The fog starts over");
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.loadMap, {
      campaignId: gmState.campaignId,
      mapId: crypt.id,
    });
    expect(await screen.findByText('"Crypt" is on the table.')).toBeTruthy();
  });

  it("does nothing when the GM cancels", async () => {
    const send = vi.fn();
    vi.stubGlobal("confirm", () => false);
    render(
      <GmMapPicker
        state={gmState}
        send={send}
        listMaps={() => Promise.resolve([crypt])}
        libraryHref="/maps"
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Place it on the table" }));
    expect(send).not.toHaveBeenCalled();
  });

  it("points to the library when it is empty", async () => {
    render(
      <GmMapPicker
        state={gmState}
        send={vi.fn()}
        listMaps={() => Promise.resolve([])}
        libraryHref="/maps?user=demo-gm"
      />,
    );
    const link = await screen.findByRole("link", { name: "Draw one" });
    expect(link.getAttribute("href")).toBe("/maps?user=demo-gm");
  });
});
