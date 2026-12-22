import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck, type TableState } from "@epiquest/schemas";
import { describeChanges } from "@epiquest/schemas";
import { describeArea } from "../areas";
import { gmState, playerView } from "../test-fixtures";
import { AreaList } from "./AreaList";
import { aimAreaDraft, GmAreaPanel, initialAreaDraft, type AreaDraft } from "./GmAreaPanel";
import { TableMap } from "./TableMap";

afterEach(cleanup);

const [LYRA] = gmState.tokens;
const fireball = {
  id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5ef",
  label: "Fireball",
  shape: "sphere" as const,
  origin: LYRA!.position,
  toward: LYRA!.position,
  size: 5,
};

function spy(reply: TableAck = { ok: true, templateId: fireball.id }) {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve(reply),
  );
}

describe("areas of effect", () => {
  it("aims a sphere with one click and a cone with two", () => {
    const draft = initialAreaDraft(gmState.map);
    expect(aimAreaDraft(draft, { column: 2, row: 2 })).toMatchObject({
      origin: { column: 2, row: 2 },
      toward: { column: 2, row: 2 },
      step: "origin",
    });
    const cone: AreaDraft = { ...draft, shape: "cone", size: 15 };
    const started = aimAreaDraft(cone, { column: 1, row: 1 });
    expect(started.step).toBe("toward");
    expect(aimAreaDraft(started, { column: 1, row: 4 })).toMatchObject({
      origin: { column: 1, row: 1 },
      toward: { column: 1, row: 4 },
      step: "origin",
    });
  });

  it("draws the prepared area for the table and says who is inside", async () => {
    const send = spy();
    const draft = {
      ...initialAreaDraft(gmState.map),
      origin: LYRA!.position,
      toward: LYRA!.position,
      size: 5,
    };
    render(<GmAreaPanel state={gmState} send={send} draft={draft} onDraftChange={vi.fn()} />);
    expect(screen.getByText(/^Preview:/).textContent).toContain("Inside: Lyra.");
    fireEvent.click(screen.getByRole("button", { name: "Draw the area" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.placeTemplate, {
      campaignId: gmState.campaignId,
      template: {
        label: "Fireball",
        shape: "sphere",
        origin: LYRA!.position,
        toward: LYRA!.position,
        size: 5,
        isVisibleToPlayers: true,
      },
    });
    expect(await screen.findByText("Fireball drawn: Lyra.")).toBeDefined();
  });

  it("lists the areas on the map and erases one", () => {
    const send = spy({ ok: true });
    const state: TableState = {
      ...gmState,
      templates: [{ ...fireball, isVisibleToPlayers: false }],
    };
    render(
      <GmAreaPanel
        state={state}
        send={send}
        draft={initialAreaDraft(state.map)}
        onDraftChange={vi.fn()}
      />,
    );
    expect(screen.getByText(/hidden from players/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Erase Fireball" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.removeTemplate, {
      campaignId: gmState.campaignId,
      templateId: fireball.id,
    });
  });

  it("shows players the area on the map, in words, and announces it", () => {
    render(
      <TableMap
        map={playerView.map}
        revealedCells={[]}
        tokens={playerView.tokens}
        fog="opaque"
        areas={[fireball]}
      />,
    );
    expect(
      screen.getByTestId(`area-${fireball.id}`).querySelectorAll("rect").length,
    ).toBeGreaterThan(0);
    cleanup();
    render(<AreaList areas={[fireball]} map={playerView.map} tokens={playerView.tokens} />);
    expect(screen.getByRole("listitem").textContent).toBe(
      `Fireball: ${describeArea(fireball)}. Inside: Lyra.`,
    );
    expect(describeChanges(playerView, { ...playerView, templates: [fireball] })).toEqual([
      "Area Fireball: 5-foot sphere centered on column 1, row 1.",
    ]);
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <GmAreaPanel
        state={gmState}
        send={spy()}
        draft={{ ...initialAreaDraft(gmState.map), shape: "cone" }}
        onDraftChange={vi.fn()}
      />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
