import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "./test-app.js";
import { createWizard } from "./test-characters.js";

describe("Rolls from the sheet", () => {
  let testApp: TestApp;
  let characterId: string;
  const http = () => request(testApp.app.getHttpServer());
  const roll = (body: object) => http().post(`/characters/${characterId}/rolls`).send(body);

  beforeAll(async () => {
    // Every die rolls 11, or its maximum below 11 sides: a d20 rolls 11, a d6 rolls 6.
    testApp = await createTestApp((sides) => Math.min(11, sides));
    characterId = await createWizard(testApp);
  }, 60_000);

  afterAll(async () => {
    await testApp.close();
  });

  it("rolls a skill with the sheet modifier", async () => {
    const response = await roll({ kind: "skill", key: "arcana" }).expect(201);
    expect(response.body).toMatchObject({
      label: "Arcana",
      expression: "1d20 + 5",
      detail: "1d20 [11] + 5 = 16",
      groups: [{ count: 1, sides: 20, rolls: [11], kept: [true] }],
      total: 16,
      visibility: "public",
    });
  });

  it("rolls with advantage or disadvantage: 2d20, the highest or the lowest", async () => {
    expect((await roll({ kind: "skill", key: "arcana", mode: "advantage" })).body).toMatchObject({
      expression: "2d20kh1 + 5",
      detail: "2d20kh1 [11, (11)] + 5 = 16",
      total: 16,
    });
    expect(
      (await roll({ kind: "attack", key: "quarterstaff", mode: "disadvantage" })).body,
    ).toMatchObject({ expression: "2d20kl1 + 1", total: 12 });
  });

  it("rejects advantage on damage", async () => {
    const response = await roll({ kind: "damage", key: "quarterstaff", mode: "advantage" });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_ROLL");
  });

  it("rolls a saving throw and an ability check", async () => {
    expect((await roll({ kind: "save", key: "int" })).body).toMatchObject({
      label: "Intelligence saving throw",
      total: 16,
    });
    expect((await roll({ kind: "ability", key: "str" })).body).toMatchObject({
      label: "Strength check",
      total: 10,
    });
  });

  it("rolls the attack and damage of an equipped weapon", async () => {
    expect((await roll({ kind: "attack", key: "quarterstaff" })).body).toMatchObject({
      label: "Attack: Quarterstaff",
      total: 12,
    });
    const damage = (await roll({ kind: "damage", key: "quarterstaff" })).body;
    expect(damage.label).toBe("Damage: Quarterstaff");
    expect(damage.expression).toMatch(/^1d6/);
    expect(damage.detail).toMatch(/^1d6 \[6\]/);
  });

  it("rejects a roll missing from the sheet, without computing anything client-side", async () => {
    const response = await roll({ kind: "attack", key: "longbow" });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_ROLL");
    expect((await roll({ kind: "skill", key: "cooking" })).body.code).toBe("INVALID_ROLL");
  });

  it("does not return the result of a hidden roll to the player", async () => {
    const response = await roll({ kind: "skill", key: "perception", visibility: "hidden" }).expect(
      201,
    );
    expect(response.body).toMatchObject({
      label: "Perception",
      visibility: "hidden",
      groups: [],
      detail: null,
      total: null,
    });
    const recent = await http().get(`/characters/${characterId}/rolls`).expect(200);
    const hidden = recent.body.find((item: { visibility: string }) => item.visibility === "hidden");
    expect(hidden).toMatchObject({ groups: [], detail: null, total: null });
  });

  it("lists the latest rolls, newest first", async () => {
    const recent = await http().get(`/characters/${characterId}/rolls`).expect(200);
    expect(recent.body[0].label).toBe("Perception");
    expect(recent.body.length).toBeGreaterThanOrEqual(5);
  });
});
