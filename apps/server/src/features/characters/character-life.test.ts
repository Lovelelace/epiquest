import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "./test-app.js";
import { createWizard } from "./test-characters.js";

describe("Character life", () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const act = (id: string, body: object) => http().post(`/characters/${id}/actions`).send(body);

  beforeAll(async () => {
    // Hit dice fixed at 3 (d6) for the short rest.
    testApp = await createTestApp(() => 3);
  }, 60_000);

  afterAll(async () => {
    await testApp.close();
  });

  it("applies damage, temporary HP and healing with the engine rules", async () => {
    const id = await createWizard(testApp);
    await act(id, { type: "temporary-hit-points", amount: 3 }).expect(200);
    const hurt = await act(id, { type: "damage", amount: 5 }).expect(200);
    expect(hurt.body.state).toMatchObject({ currentHitPoints: 6, temporaryHitPoints: 0 });
    const healed = await act(id, { type: "heal", amount: 10 });
    expect(healed.body.state.currentHitPoints).toBe(8);
  });

  it("short rest: hit die + Con, server-side; rejected without hit dice", async () => {
    const id = await createWizard(testApp);
    await act(id, { type: "damage", amount: 7 });
    const rested = await act(id, { type: "short-rest", hitDice: 1 }).expect(200);
    expect(rested.body.state).toMatchObject({ currentHitPoints: 6, hitDiceRemaining: 0 });
    const refused = await act(id, { type: "short-rest", hitDice: 1 });
    expect(refused.status).toBe(422);
    expect(refused.body.code).toBe("NO_HIT_DICE_LEFT");
    const long = await act(id, { type: "long-rest" });
    expect(long.body.state).toMatchObject({ currentHitPoints: 8, hitDiceRemaining: 1 });
  });

  it("uses and gives back spell slots, within what the character has", async () => {
    const id = await createWizard(testApp);
    const cast = { type: "spell-slot", slot: 1, change: "spend" };
    await act(id, cast).expect(200);
    const spent = await act(id, cast).expect(200);
    expect(spent.body.state.spellSlotsUsed).toEqual([2]);
    const refused = await act(id, cast);
    expect(refused.status).toBe(422);
    expect(refused.body.code).toBe("NO_SPELL_SLOT_LEFT");
    const back = await act(id, { ...cast, change: "recover" }).expect(200);
    expect(back.body.state.spellSlotsUsed).toEqual([1]);
    const { body: history } = await http().get(`/characters/${id}/history`);
    expect(history[0].summary).toBe("Got back a level 1 spell slot.");
    expect((await act(id, { type: "long-rest" })).body.state.spellSlotsUsed).toEqual([0]);
  });

  it("recomputes carried weight when the inventory changes", async () => {
    const id = await createWizard(testApp);
    const before = await http().get(`/characters/${id}`);
    const added = await act(id, { type: "add-item", slug: "chain-mail", quantity: 1 }).expect(200);
    expect(added.body.statistics.carrying.weight).toBe(before.body.statistics.carrying.weight + 55);
    expect(added.body.statistics.carrying.encumbrance).toBe("encumbered");
    const equipped = await act(id, { type: "equip-item", slug: "chain-mail", isEquipped: true });
    expect(equipped.body.statistics.armorClass).toBe(16);
    const removed = await act(id, { type: "remove-item", slug: "chain-mail", quantity: 1 });
    expect(removed.body.statistics.carrying.weight).toBe(before.body.statistics.carrying.weight);
    expect((await act(id, { type: "add-item", slug: "lightsaber", quantity: 1 })).body.code).toBe(
      "ITEM_NOT_FOUND",
    );
  });

  it("spends money making change, rejects spending beyond the purse", async () => {
    const id = await createWizard(testApp);
    const spent = await act(id, { type: "money", delta: { sp: -3 } }).expect(200);
    expect(spent.body.state.money).toEqual({ cp: 0, sp: 2, ep: 1, gp: 14, pp: 0 });
    const refused = await act(id, { type: "money", delta: { gp: -100 } });
    expect(refused.body.code).toBe("INSUFFICIENT_FUNDS");
  });

  it("saves notes and logs every change in the history", async () => {
    const id = await createWizard(testApp);
    await act(id, { type: "notes", notes: "Owes 3 gp to the innkeeper." });
    await act(id, { type: "damage", amount: 2 });
    const { body } = await http().get(`/characters/${id}/history`).expect(200);
    expect(body.map((entry: { type: string }) => entry.type)).toEqual([
      "damage",
      "notes",
      "created",
    ]);
    expect(body[0].summary).toBe("Took 2 damage.");
    expect((await http().get(`/characters/${id}`)).body.state.notes).toBe(
      "Owes 3 gp to the innkeeper.",
    );
  });

  it("rejects an invalid action", async () => {
    const id = await createWizard(testApp);
    const response = await act(id, { type: "damage", amount: -5 });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_INPUT");
  });
});
