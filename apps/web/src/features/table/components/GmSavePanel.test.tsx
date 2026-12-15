import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck, type TableState } from "@epiquest/schemas";
import { gmState } from "../test-fixtures";
import { GmSavePanel } from "./GmSavePanel";

afterEach(cleanup);

const [LYRA, BOSS] = gmState.tokens;
const roll = gmState.rolls[1]!;
const state: TableState = {
  ...gmState,
  templates: [
    {
      id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5ef",
      label: "Ice Storm",
      shape: "sphere",
      origin: LYRA!.position,
      toward: LYRA!.position,
      size: 5,
      isVisibleToPlayers: true,
    },
  ],
};

describe("GmSavePanel", () => {
  it("takes the targets from an area and sends the saving throw", async () => {
    const send = vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
      Promise.resolve({
        ok: true,
        save: {
          damageRoll: { ...roll, total: 9 },
          results: [
            {
              tokenId: LYRA!.id,
              total: 11,
              isSuccess: false,
              damage: 9,
              damageApplied: 9,
              isBonusKnown: true,
              isAutomaticFailure: false,
              mode: "normal",
              reasons: [],
            },
          ],
        },
      }),
    );
    render(<GmSavePanel state={state} send={send} />);
    fireEvent.change(screen.getByLabelText("Take the targets from an area"), {
      target: { value: state.templates[0]!.id },
    });
    expect((screen.getByRole("checkbox", { name: "Lyra" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("checkbox", { name: BOSS!.name }) as HTMLInputElement).checked).toBe(
      false,
    );
    fireEvent.change(screen.getByLabelText("DC"), { target: { value: "14" } });
    fireEvent.click(screen.getByRole("button", { name: "Roll the saving throws" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.save, {
      campaignId: state.campaignId,
      label: "Ice Storm",
      tokenIds: [LYRA!.id],
      ability: "dex",
      dc: 14,
      damage: "8d6",
      damageType: "fire",
      onSuccess: "half",
      applyDamage: true,
      visibility: "public",
    });
    expect(
      await screen.findByText("Ice Storm: 0 successes, 1 failure, 9 damage rolled."),
    ).toBeDefined();
    expect(screen.getByText("Lyra: 11, failure, 9 fire damage (0 / 12 HP).")).toBeDefined();
  });

  it("asks who saves before rolling", () => {
    const send = vi.fn();
    render(<GmSavePanel state={state} send={send} />);
    fireEvent.click(screen.getByRole("button", { name: "Roll the saving throws" }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByText("Choose who makes the saving throw.")).toBeDefined();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<GmSavePanel state={state} send={vi.fn()} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
