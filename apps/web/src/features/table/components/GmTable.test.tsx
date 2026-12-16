import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck, type TableState } from "@epiquest/schemas";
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

  it("puts the map in the middle and the chat, tokens and map tools in sidebar tabs", () => {
    renderGm();
    expect(screen.getByRole("region", { name: "Map" })).toBeDefined();
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Chat", "Combat", "Bestiary", "Rules", "Journal", "Tokens", "Map"]);
    expect(screen.getByRole("tab", { name: "Chat" }).getAttribute("aria-selected")).toBe("true");
  });

  it("moves between tabs with the arrow keys", () => {
    renderGm();
    const chat = screen.getByRole("tab", { name: "Chat" });
    fireEvent.keyDown(chat, { key: "ArrowRight" });
    const combat = screen.getByRole("tab", { name: "Combat" });
    expect(combat.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(combat);
    fireEvent.keyDown(combat, { key: "End" });
    expect(screen.getByRole("tab", { name: "Map" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Map" }), { key: "ArrowRight" });
    expect(chat.getAttribute("aria-selected")).toBe("true");
  });

  it("hides and shows the sidebar", () => {
    renderGm();
    const toggle = screen.getByRole("button", { name: "Hide the panel" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(toggle.textContent).toBe("Show the panel");
  });

  it("shows the GM hidden tokens and their notes", () => {
    renderGm();
    fireEvent.click(screen.getByRole("tab", { name: "Tokens" }));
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
    fireEvent.click(screen.getByRole("radio", { name: "Walls" }));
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

  it("moves a token dragged onto another cell, and says why a move is refused", async () => {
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
    const lyra = gmState.tokens[0]!;
    const store = new Map<string, string>();
    const dataTransfer = {
      setData: (type: string, value: string) => store.set(type, value),
      getData: (type: string) => store.get(type) ?? "",
      get types() {
        return [...store.keys()];
      },
      dropEffect: "none",
      effectAllowed: "all",
    };
    fireEvent.dragStart(screen.getByTestId(`token-${lyra.id}`), { dataTransfer });
    fireEvent.dragOver(screen.getByTestId("cell-2-1"), { dataTransfer });
    expect(screen.getByTestId("cell-2-1").getAttribute("data-drop-target")).toBe("true");
    fireEvent.drop(screen.getByTestId("cell-2-1"), { dataTransfer });
    expect(sendSpy).toHaveBeenCalledWith(TABLE_EVENTS.moveToken, {
      campaignId: gmState.campaignId,
      tokenId: lyra.id,
      position: { column: 2, row: 1 },
    });
    expect(await screen.findByText("Lyra moved to column 3, row 2.")).toBeDefined();

    sendSpy.mockResolvedValueOnce({
      ok: false,
      error: { code: "BLOCKED_BY_WALL", message: "A wall blocks this move." },
    });
    fireEvent.dragStart(screen.getByTestId(`token-${lyra.id}`), { dataTransfer });
    fireEvent.drop(screen.getByTestId("cell-3-0"), { dataTransfer });
    expect(await screen.findByText("Lyra cannot go there: A wall blocks this move.")).toBeDefined();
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
    fireEvent.click(screen.getByRole("radio", { name: "Walls" }));
    fireEvent.click(screen.getByTestId("cell-0-0"));
    expect(sendSpy).not.toHaveBeenCalled();
    expect(screen.getByText(/outer edge of the map is already closed/)).toBeDefined();
  });

  describe("doors", () => {
    const edge = { orientation: "horizontal", column: 1, row: 1 } as const;
    const renderWithWalls = (walls: TableState["map"]["walls"]) => {
      const sendSpy = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
        Promise.resolve({ ok: true }),
      );
      render(
        <GmTable
          state={{ ...gmState, map: { ...gmState.map, walls } }}
          status="connected"
          refusal={null}
          playersViewHref={PLAYERS_HREF}
          send={sendSpy}
        />,
      );
      return sendSpy;
    };

    it("in doors mode, places a closed door on an empty edge", async () => {
      const sendSpy = renderWithWalls([]);
      fireEvent.click(screen.getByRole("radio", { name: "Doors" }));
      fireEvent.click(screen.getByTestId("cell-1-1"));
      await waitFor(() => expect(sendSpy).toHaveBeenCalled());
      expect(sendSpy).toHaveBeenCalledWith(TABLE_EVENTS.setWalls, {
        campaignId: gmState.campaignId,
        walls: [{ ...edge, door: { isOpen: false } }],
        isPresent: true,
      });
      expect(
        await screen.findByText("Closed door placed between rows 1 and 2, column 2."),
      ).toBeDefined();
    });

    it("in doors mode, opens the closed door already on the edge", async () => {
      const sendSpy = renderWithWalls([{ ...edge, door: { isOpen: false } }]);
      fireEvent.click(screen.getByRole("radio", { name: "Doors" }));
      fireEvent.click(screen.getByTestId("cell-1-1"));
      await waitFor(() => expect(sendSpy).toHaveBeenCalled());
      expect(sendSpy).toHaveBeenCalledWith(TABLE_EVENTS.setDoor, {
        campaignId: gmState.campaignId,
        edge,
        isOpen: true,
      });
      expect(await screen.findByText("Door opened between rows 1 and 2, column 2.")).toBeDefined();
    });

    it("closes a door from the wall list, without the mouse", async () => {
      const sendSpy = renderWithWalls([{ ...edge, door: { isOpen: true } }]);
      fireEvent.click(screen.getByRole("tab", { name: "Map" }));
      expect(screen.getByText("Open door between rows 1 and 2, column 2")).toBeDefined();
      fireEvent.click(
        screen.getByRole("button", { name: "Close the door between rows 1 and 2, column 2" }),
      );
      await waitFor(() => expect(sendSpy).toHaveBeenCalled());
      expect(sendSpy).toHaveBeenCalledWith(TABLE_EVENTS.setDoor, {
        campaignId: gmState.campaignId,
        edge,
        isOpen: false,
      });
    });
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

  it("offers the dice roller to the GM, in the Rolls tab", () => {
    renderGm();
    expect(screen.getByRole("heading", { name: "Roll the dice" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Open the dice tray" })).toBeDefined();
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
