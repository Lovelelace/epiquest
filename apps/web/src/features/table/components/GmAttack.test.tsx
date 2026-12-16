import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TABLE_EVENTS,
  type AttackOutcome,
  type TableAck,
  type TableState,
} from "@epiquest/schemas";
import { gmState } from "../test-fixtures";
import { characterIdFrom, GmAddCharacter } from "./GmAddCharacter";
import { describeOutcome, GmAttackPanel } from "./GmAttackPanel";

afterEach(cleanup);

const [LYRA, BOSS] = gmState.tokens;
const roll = gmState.rolls[1]!;

function outcome(changes: Partial<AttackOutcome>): AttackOutcome {
  return {
    isHit: true,
    isCritical: false,
    mode: "normal",
    reasons: [],
    attackRoll: { ...roll, total: 17 },
    damageRoll: { ...roll, total: 6 },
    damageApplied: 6,
    targetArmorClass: 14,
    ...changes,
  };
}

function spy(reply: TableAck) {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve(reply),
  );
}

describe("GmAttackPanel", () => {
  it("defaults to the combatant whose turn it is and sends the attack", async () => {
    const state: TableState = {
      ...gmState,
      combat: {
        round: 1,
        currentTokenId: BOSS!.id,
        combatants: [
          { tokenId: LYRA!.id, initiative: 10 },
          { tokenId: BOSS!.id, initiative: 15 },
        ],
      },
    };
    const send = spy({ ok: true, attack: outcome({}) });
    render(<GmAttackPanel state={state} send={send} />);
    expect((screen.getByLabelText("Attacker") as HTMLSelectElement).value).toBe(BOSS!.id);
    fireEvent.change(screen.getByLabelText("Target"), { target: { value: LYRA!.id } });
    fireEvent.click(screen.getByRole("radio", { name: "Advantage" }));
    fireEvent.click(screen.getByRole("button", { name: "Roll the attack" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.attack, {
      campaignId: gmState.campaignId,
      attackerId: BOSS!.id,
      attackIndex: 0,
      targetId: LYRA!.id,
      mode: "advantage",
      // The server keeps the roll secret anyway: the boss is hidden from players.
      visibility: "public",
      applyDamage: true,
    });
    expect(
      await screen.findByText(
        "Goblin Boss hits Lyra (17 against Armor Class 14): 6 damage, Lyra now has 3 / 12 HP.",
      ),
    ).toBeDefined();
    expect(
      (screen.getByRole("checkbox", { name: "Secret roll (GM only)" }) as HTMLInputElement).checked,
    ).toBe(true);
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<GmAttackPanel state={gmState} send={spy({ ok: true })} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

describe("describeOutcome", () => {
  it("tells a miss, a critical hit, a defeat and an unknown Armor Class apart", () => {
    expect(
      describeOutcome(
        LYRA!,
        BOSS!,
        outcome({ isHit: false, damageRoll: null, damageApplied: null }),
      ),
    ).toBe("Lyra misses Goblin Boss (17 against Armor Class 14).");
    expect(describeOutcome(LYRA!, BOSS!, outcome({ isCritical: true, damageApplied: 21 }))).toBe(
      "Critical hit! Lyra hits Goblin Boss (17 against Armor Class 14): 6 damage, Goblin Boss now has 0 / 21 HP, defeated.",
    );
    expect(
      describeOutcome(
        LYRA!,
        BOSS!,
        outcome({ isHit: null, targetArmorClass: null, damageApplied: null }),
      ),
    ).toBe(
      "Lyra rolls 17 against Goblin Boss, whose Armor Class is unknown: 6 damage if it hits, not applied.",
    );
  });
});

describe("GmAddCharacter", () => {
  it("finds the character id in a sheet link", () => {
    expect(
      characterIdFrom("http://localhost:3001/characters/1B2C3D4E-0000-4000-8000-000000000001"),
    ).toBe("1b2c3d4e-0000-4000-8000-000000000001");
    expect(characterIdFrom("not a link")).toBeNull();
  });

  it("asks the server to add the character next to the chosen cell", async () => {
    const send = spy({ ok: true, tokenIds: ["aaaaaaaa-0000-4000-8000-000000000001"] });
    render(<GmAddCharacter state={gmState} send={send} placeAt={{ column: 0, row: 0 }} />);
    fireEvent.change(screen.getByLabelText("Link to the character sheet"), {
      target: { value: "http://localhost:3001/characters/1b2c3d4e-0000-4000-8000-000000000001" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add to the map" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.addCharacter, {
      campaignId: gmState.campaignId,
      characterId: "1b2c3d4e-0000-4000-8000-000000000001",
      position: { column: 1, row: 0 },
    });
    expect(await screen.findByText(/^Character placed at column 2, row 1/)).toBeDefined();
  });

  it("explains a link without a character id", () => {
    const send = spy({ ok: true });
    render(<GmAddCharacter state={gmState} send={send} placeAt={{ column: 0, row: 0 }} />);
    fireEvent.change(screen.getByLabelText("Link to the character sheet"), {
      target: { value: "my character" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add to the map" }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByText(/^Paste the link to a character sheet/)).toBeDefined();
  });
});

describe("describeOutcome: conditions", () => {
  it("says why the roll had advantage", () => {
    const text = describeOutcome(
      LYRA!,
      BOSS!,
      outcome({
        mode: "advantage",
        reasons: ["advantage: target prone, within 5 ft"],
        damageApplied: null,
      }),
    );
    expect(text).toBe(
      "Lyra hits Goblin Boss (17 against Armor Class 14, with advantage: target prone, within 5 ft): 6 damage, not applied.",
    );
  });

  it("says when advantage and disadvantage cancel out", () => {
    const text = describeOutcome(
      LYRA!,
      BOSS!,
      outcome({
        isHit: false,
        mode: "normal",
        reasons: ["advantage: target stunned", "disadvantage: attacker poisoned"],
      }),
    );
    expect(text).toBe(
      "Lyra misses Goblin Boss (17 against Armor Class 14, advantage and disadvantage cancel out).",
    );
  });
});
