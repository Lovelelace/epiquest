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
import { GmAddCharacter } from "./GmAddCharacter";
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
  const ELARA = { id: "1b2c3d4e-0000-4000-8000-000000000001", name: "Elara" };
  const LEA = { id: "22222222-2222-4222-8222-222222222222", name: "Léa", character: ELARA };
  const TOM = { id: "44444444-4444-4444-8444-444444444444", name: "Tom", character: null };
  const game = { ...gmState, campaignId: "77777777-7777-4777-8777-777777777777" };
  const placeAt = { column: 0, row: 0 };

  it("places a player's character next to the chosen cell", async () => {
    const send = spy({ ok: true, tokenIds: ["aaaaaaaa-0000-4000-8000-000000000001"] });
    render(<GmAddCharacter state={game} send={send} placeAt={placeAt} players={[LEA, TOM]} />);
    expect(screen.getByText("Tom: no character chosen yet")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Add Elara to the map" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.addCharacter, {
      campaignId: game.campaignId,
      characterId: ELARA.id,
      position: { column: 1, row: 0 },
    });
    expect(await screen.findByText(/^Elara placed at column 2, row 1.*Léa's\.$/)).toBeDefined();
  });

  it("does not offer a character already on the map", () => {
    const [token, ...others] = game.tokens;
    const tokens = [{ ...token!, characterId: ELARA.id }, ...others];
    render(
      <GmAddCharacter
        state={{ ...game, tokens }}
        send={spy({ ok: true })}
        placeAt={placeAt}
        players={[LEA]}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("On the map")).toBeDefined();
  });

  it("says when nobody has joined yet", () => {
    render(<GmAddCharacter state={game} send={spy({ ok: true })} placeAt={placeAt} players={[]} />);
    expect(screen.getByText("No player has joined the game yet.")).toBeDefined();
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
