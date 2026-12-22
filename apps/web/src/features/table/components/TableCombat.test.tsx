import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TABLE_EVENTS,
  type PlayerTableView,
  type TableAck,
  type TableState,
} from "@epiquest/schemas";
import { describeChanges } from "@epiquest/schemas";
import { gmState, playerView } from "../test-fixtures";
import { GmCombatPanel } from "./GmCombatPanel";
import { PlayerCombatPanel } from "./PlayerCombatPanel";

afterEach(cleanup);

const [LYRA, BOSS] = gmState.tokens;
const preparing: TableState = {
  ...gmState,
  combat: {
    round: 0,
    currentTokenId: null,
    combatants: [
      { tokenId: LYRA!.id, initiative: 9 },
      { tokenId: BOSS!.id, initiative: null },
    ],
  },
};
const running: TableState = {
  ...preparing,
  combat: {
    round: 2,
    currentTokenId: BOSS!.id,
    combatants: [
      { tokenId: LYRA!.id, initiative: 9 },
      { tokenId: BOSS!.id, initiative: 17 },
    ],
  },
};

function recordingSend(reply: TableAck = { ok: true }) {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve(reply),
  );
}

describe("GmCombatPanel", () => {
  it("adds a token to the combat", async () => {
    const send = recordingSend();
    render(<GmCombatPanel state={gmState} send={send} />);
    expect(screen.getByText("No combat.")).toBeDefined();
    fireEvent.change(screen.getByLabelText("Token to add"), { target: { value: BOSS!.id } });
    fireEvent.click(screen.getByRole("button", { name: "Add to the combat" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.combat, {
      campaignId: gmState.campaignId,
      action: { type: "add", tokenIds: [BOSS!.id] },
    });
    expect(await screen.findByText("Goblin Boss joins the combat.")).toBeDefined();
  });

  it("asks the server to roll a missing initiative with the bonus typed", async () => {
    const send = recordingSend({
      ok: true,
      roll: {
        ...gmState.rolls[1]!,
        label: "Initiative: Goblin Boss",
        total: 18,
      },
    });
    render(<GmCombatPanel state={preparing} send={send} />);
    const boss = screen.getAllByRole("listitem")[1]!;
    expect(within(boss).getByText("Initiative not rolled")).toBeDefined();
    fireEvent.change(within(boss).getByLabelText("Initiative bonus for Goblin Boss"), {
      target: { value: "2" },
    });
    fireEvent.click(within(boss).getByRole("button", { name: "Roll initiative for Goblin Boss" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.rollInitiative, {
      campaignId: gmState.campaignId,
      tokenId: BOSS!.id,
      modifier: 2,
    });
    expect(await screen.findByText("Goblin Boss rolls 18 for initiative.")).toBeDefined();
  });

  it("shows the turn order, whose turn it is, and passes the turn", () => {
    const send = recordingSend();
    render(<GmCombatPanel state={running} send={send} />);
    expect(screen.getByText("Round 2: Goblin Boss's turn.")).toBeDefined();
    const [first, second] = screen.getAllByRole("listitem");
    expect(first!.getAttribute("aria-current")).toBe("true");
    expect(first!.textContent).toContain("Goblin Boss");
    expect(second!.textContent).toContain("Lyra");
    fireEvent.click(screen.getByRole("button", { name: "Next turn" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.combat, {
      campaignId: gmState.campaignId,
      action: { type: "next" },
    });
  });

  it("applies damage without going below 0 HP", async () => {
    const send = recordingSend();
    render(<GmCombatPanel state={running} send={send} />);
    fireEvent.change(screen.getByLabelText("Amount for Lyra"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "Damage Lyra" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.setHitPoints, {
      campaignId: gmState.campaignId,
      tokenId: LYRA!.id,
      current: 0,
    });
    expect(await screen.findByText("Lyra: 0 / 12 HP, down.")).toBeDefined();
  });

  it("reports a refusal from the server", async () => {
    const send = recordingSend({
      ok: false,
      error: { code: "MISSING_INITIATIVE", message: "Every combatant needs an initiative." },
    });
    render(<GmCombatPanel state={preparing} send={send} />);
    fireEvent.click(screen.getByRole("button", { name: "Start the combat" }));
    expect(await screen.findByText("Refused: Every combatant needs an initiative.")).toBeDefined();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<GmCombatPanel state={running} send={recordingSend()} />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});

describe("players and combat", () => {
  const view: PlayerTableView = {
    ...playerView,
    combat: {
      round: 1,
      currentTokenId: LYRA!.id,
      combatants: [{ tokenId: LYRA!.id, initiative: 9 }],
    },
  };

  it("shows players the turn order, read-only", () => {
    render(<PlayerCombatPanel view={view} />);
    expect(screen.getByText("Round 1: Lyra's turn.")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("announces the start, each new turn and the end of the combat", () => {
    expect(describeChanges(playerView, view)).toEqual(["Round 1: Lyra's turn."]);
    const hidden = { ...view, combat: { ...view.combat!, currentTokenId: null } };
    expect(describeChanges(view, hidden)).toEqual(["Round 1: a hidden creature is acting."]);
    expect(describeChanges(view, playerView)).toEqual(["The combat is over."]);
    expect(describeChanges(view, { ...view, revision: view.revision + 1 })).toEqual([]);
  });
});
