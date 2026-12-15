import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { gmState, playerView } from "../test-fixtures";
import { ConditionToggles } from "./ConditionToggles";
import { PlayerTokenTable } from "./PlayerTokenTable";
import { TableMap } from "./TableMap";

afterEach(cleanup);

const lyra = { ...gmState.tokens[0]!, conditions: ["poisoned" as const] };

describe("conditions", () => {
  it("lets the GM put a token under a condition", async () => {
    const send = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
      Promise.resolve({ ok: true }),
    );
    const { container } = render(
      <ConditionToggles token={lyra} campaignId={gmState.campaignId} send={send} />,
    );
    expect(container.querySelector("summary")?.textContent).toBe("Conditions of Lyra: Poisoned");
    fireEvent.click(screen.getByRole("checkbox", { name: "Prone", hidden: true }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setCondition, {
      campaignId: gmState.campaignId,
      tokenId: lyra.id,
      condition: "prone",
      isActive: true,
      rounds: null,
    });
    expect(await screen.findByText("Lyra is prone.")).toBeDefined();
  });

  it("gives a condition a duration in rounds and shows the rounds left", async () => {
    const send = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
      Promise.resolve({ ok: true }),
    );
    const timed = { ...lyra, conditionRounds: [{ condition: "poisoned" as const, rounds: 3 }] };
    const { container } = render(
      <ConditionToggles token={timed} campaignId={gmState.campaignId} send={send} />,
    );
    expect(container.querySelector("summary")?.textContent).toBe(
      "Conditions of Lyra: Poisoned (3 rounds left)",
    );
    fireEvent.change(screen.getByLabelText("Lasts (rounds, empty until removed)"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Frightened", hidden: true }));
    expect(send).toHaveBeenCalledWith(
      TABLE_EVENTS.setCondition,
      expect.objectContaining({ condition: "frightened", rounds: 2 }),
    );
    expect(await screen.findByText("Lyra is frightened for 2 rounds.")).toBeDefined();
  });

  it("marks the token on the map and lists its conditions for players", () => {
    const tokens = [
      { ...playerView.tokens[0]!, conditions: ["prone" as const, "poisoned" as const] },
    ];
    render(<TableMap map={playerView.map} revealedCells={[]} tokens={tokens} fog="opaque" />);
    expect(screen.getByTestId(`conditions-${tokens[0]!.id}`).textContent).toBe("2");
    cleanup();
    render(<PlayerTokenTable tokens={tokens} />);
    expect(screen.getByRole("cell", { name: "Prone, poisoned" })).toBeDefined();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <ConditionToggles token={lyra} campaignId={gmState.campaignId} send={vi.fn()} />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
