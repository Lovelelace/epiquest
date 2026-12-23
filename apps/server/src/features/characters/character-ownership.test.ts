import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "./test-app.js";
import { createWizard, draftWith, WIZARD_CHOICES } from "./test-characters.js";

describe("character ownership (SEC-07)", () => {
  let testApp: TestApp;
  let other: Awaited<ReturnType<TestApp["signUp"]>>;

  beforeAll(async () => {
    testApp = await createTestApp();
    other = await testApp.signUp("Léa");
  }, 120_000);

  afterAll(async () => {
    await testApp.close();
  });

  const routes = (id: string) =>
    [
      ["get", `/characters/${id}`],
      ["get", `/characters/${id}/rolls`],
      ["post", `/characters/${id}/rolls`],
      ["post", `/characters/${id}/actions`],
      ["get", `/characters/${id}/history`],
      ["get", `/characters/${id}/level-up`],
      ["post", `/characters/${id}/level-up`],
      ["get", `/characters/${id}/sheet.pdf`],
    ] as const;

  it("hides a character from other accounts, on every route", async () => {
    const id = await createWizard(testApp);
    for (const [method, path] of routes(id)) {
      const response = await other()[method](path).send();
      expect([path, response.status, response.body.code]).toEqual([
        path,
        404,
        "CHARACTER_NOT_FOUND",
      ]);
    }
  });

  it("asks a visitor to sign in, on every route", async () => {
    const id = await createWizard(testApp);
    for (const [method, path] of [...routes(id), ["get", "/characters"] as const]) {
      const response = await testApp.visitor()[method](path).send();
      expect([path, response.status]).toEqual([path, 401]);
    }
  });

  it("lists the account's own characters, the last changed first", async () => {
    const mine = await testApp.signUp("Tom");
    expect((await mine().get("/characters")).body).toEqual([]);
    const asTom: TestApp = { ...testApp, http: mine };
    const first = await createWizard(asTom, { name: "First" });
    await createWizard(asTom, { name: "Second" });
    await mine().post(`/characters/${first}/actions`).send({ type: "damage", amount: 1 });
    const { body } = await mine().get("/characters");
    expect(body.map((character: { name: string }) => character.name)).toEqual(["First", "Second"]);
    expect(body[0]).toEqual({
      id: first,
      name: "First",
      level: 1,
      species: { slug: "high-elf", name: "High Elf" },
      class: { slug: "wizard", name: "Wizard" },
    });
  });

  it("lets the mobile app in with its token, as the same account", async () => {
    const { body: opened } = await testApp
      .visitor()
      .post("/auth/app/register")
      .send({ email: "nora@example.com", password: "correct horse battery", displayName: "Nora" })
      .expect(201);
    const authorization = `Bearer ${(opened as { token: string }).token}`;
    const draftId = await draftWith({ http: testApp.visitor }, WIZARD_CHOICES);
    const created = await testApp
      .visitor()
      .post(`/character-drafts/${draftId}/character`)
      .set("Authorization", authorization)
      .expect(201);
    const { id } = created.body as { id: string };
    const list = await testApp.visitor().get("/characters").set("Authorization", authorization);
    expect(list.body).toEqual([expect.objectContaining({ id })]);
    await testApp
      .visitor()
      .post(`/characters/${id}/actions`)
      .set("Authorization", authorization)
      .send({ type: "damage", amount: 1 })
      .expect(200);
    // Someone else's draft, now that it has an owner.
    const draft = await testApp
      .visitor()
      .post("/character-drafts")
      .set("Authorization", authorization);
    const { id: ownDraft } = draft.body as { id: string };
    await testApp.visitor().get(`/character-drafts/${ownDraft}`).expect(404);
  });

  it("lets a visitor prepare a draft, and save it once signed in", async () => {
    const draftId = await draftWith({ http: testApp.visitor }, WIZARD_CHOICES);
    const preview = await testApp.visitor().get(`/character-drafts/${draftId}/preview`);
    expect(preview.body.violations).toEqual([]);
    const refused = await testApp.visitor().post(`/character-drafts/${draftId}/character`);
    expect(refused.status).toBe(401);
    const created = await other().post(`/character-drafts/${draftId}/character`);
    expect(created.status).toBe(201);
    expect((await other().get(`/characters/${created.body.id}`)).status).toBe(200);
  });

  it("gives a visitor's draft to the first account that opens it", async () => {
    const draftId = await draftWith({ http: testApp.visitor }, WIZARD_CHOICES);
    expect((await other().get(`/character-drafts/${draftId}`)).status).toBe(200);
    const someoneElse = await testApp.signUp("Max");
    expect((await someoneElse().get(`/character-drafts/${draftId}`)).status).toBe(404);
    expect((await someoneElse().post(`/character-drafts/${draftId}/character`)).status).toBe(404);
    expect((await testApp.visitor().get(`/character-drafts/${draftId}`)).status).toBe(404);
    expect((await other().post(`/character-drafts/${draftId}/character`)).status).toBe(201);
  });

  it("keeps an account's draft to itself", async () => {
    const draftId = await draftWith(testApp, WIZARD_CHOICES);
    for (const http of [other, testApp.visitor]) {
      expect((await http().get(`/character-drafts/${draftId}`)).status).toBe(404);
      expect((await http().get(`/character-drafts/${draftId}/options`)).status).toBe(404);
      expect((await http().get(`/character-drafts/${draftId}/preview`)).status).toBe(404);
      expect((await http().post(`/character-drafts/${draftId}/ability-rolls`)).status).toBe(404);
      expect(
        (await http().patch(`/character-drafts/${draftId}`).send({ step: "class" })).status,
      ).toBe(404);
    }
    expect((await other().post(`/character-drafts/${draftId}/character`)).status).toBe(404);
  });

  it("creates one character from a draft, even asked twice at once", async () => {
    const draftId = await draftWith(testApp, WIZARD_CHOICES);
    const create = () => testApp.http().post(`/character-drafts/${draftId}/character`);
    const statuses = (await Promise.all([create(), create()])).map(({ status }) => status);
    expect(statuses.sort()).toEqual([201, 404]);
  });
});
