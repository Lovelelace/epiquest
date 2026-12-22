import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapEditor } from "./MapEditor";
import { CAMPAIGN_ID, mockMapApi, savedMap } from "./test-library";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const mapId = savedMap().id;

async function openEditor() {
  const api = mockMapApi();
  const { container } = render(
    <MapEditor campaignId={CAMPAIGN_ID} demoUserId="demo-gm" mapId={mapId} libraryHref="/maps" />,
  );
  await screen.findByRole("button", { name: "Save the map" });
  return { ...api, container };
}

function fillArea(area: { from: [number, number]; to: [number, number]; side: string }) {
  const form = screen.getByRole("form", { name: "Walls and doors from the keyboard" });
  const field = (name: string) => within(form).getByRole("spinbutton", { name });
  fireEvent.change(field("Start column"), { target: { value: String(area.from[0]) } });
  fireEvent.change(field("Start row"), { target: { value: String(area.from[1]) } });
  fireEvent.change(field("End column"), { target: { value: String(area.to[0]) } });
  fireEvent.change(field("End row"), { target: { value: String(area.to[1]) } });
  fireEvent.change(within(form).getByRole("combobox", { name: "Side" }), {
    target: { value: area.side },
  });
  return form;
}

describe("MapEditor", () => {
  it("shows how to draw a map on an empty map", async () => {
    await openEditor();
    const help = screen.getByText("How to draw a map").closest("details");
    expect(help?.open).toBe(true);
  });

  it("draws a wall from the keyboard and saves it in the library", async () => {
    const api = await openEditor();
    const form = fillArea({ from: [3, 1], to: [3, 4], side: "east" });
    fireEvent.click(within(form).getByRole("button", { name: "Place walls" }));
    expect(screen.getByRole("status").textContent).toContain("4 walls placed.");
    expect(screen.getByText("Unsaved changes")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save the map" }));
    await screen.findByText("Everything is saved");
    expect(api.stored(mapId)?.walls).toHaveLength(4);
    expect(api.stored(mapId)?.walls[0]).toEqual({ orientation: "vertical", column: 3, row: 0 });
  });

  it("places a closed door, then opens it from the wall list", async () => {
    await openEditor();
    const form = fillArea({ from: [2, 2], to: [2, 2], side: "south" });
    fireEvent.click(within(form).getByRole("button", { name: "Place closed doors" }));
    expect(screen.getByRole("status").textContent).toContain("1 closed door placed.");
    fireEvent.click(screen.getByRole("button", { name: /^Open the door/ }));
    expect(screen.getByRole("status").textContent).toContain("Door opened");
  });

  it("says nothing changes along the outer edge of the map", async () => {
    await openEditor();
    const form = fillArea({ from: [1, 1], to: [1, 4], side: "west" });
    fireEvent.click(within(form).getByRole("button", { name: "Place walls" }));
    expect(screen.getByRole("status").textContent).toContain("outer edge of the map");
  });

  it("drops the walls a smaller size leaves outside, and says how many", async () => {
    await openEditor();
    const form = fillArea({ from: [5, 1], to: [5, 1], side: "east" });
    fireEvent.click(within(form).getByRole("button", { name: "Place walls" }));
    fireEvent.change(screen.getByRole("spinbutton", { name: "Squares wide" }), {
      target: { value: "5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply the size" }));
    expect(screen.getByRole("status").textContent).toContain(
      "Map resized to 5 by 4 squares; 1 walls or doors outside it were removed.",
    );
  });

  it("asks before going back to the maps with unsaved changes", async () => {
    await openEditor();
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    fireEvent.click(
      within(fillArea({ from: [1, 1], to: [1, 1], side: "east" })).getByRole("button", {
        name: "Place walls",
      }),
    );
    fireEvent.click(screen.getByRole("link", { name: "Back to the maps" }));
    expect(confirm).toHaveBeenCalledWith("Leave the editor? Your unsaved changes will be lost.");
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
  });

  it("has no accessibility violation", async () => {
    const { container } = await openEditor();
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
