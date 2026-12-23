import type request from "supertest";
import type { TestApp } from "./test-app.js";

/** High elf acolyte wizard: the "high-elf-wizard" reference character at level 1. */
export const WIZARD_CHOICES = {
  name: "Elara",
  species: "high-elf",
  class: "wizard",
  background: "acolyte",
  abilityMethod: "standard-array",
  baseAbilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
  chosenSkills: ["arcana", "investigation"],
  cantrips: ["fire-bolt", "light", "mage-hand"],
  spells: ["magic-missile", "shield"],
};

/** Requests of one account or visitor. */
type TestRequests = Pick<ReturnType<typeof request>, "get" | "post" | "patch">;

/** Creates a draft with these choices and the first option of each equipment choice. */
export async function draftWith(
  testApp: { http: () => TestRequests },
  choices: object,
): Promise<string> {
  const { http } = testApp;
  const { body } = await http().post("/character-drafts");
  const id = body.id as string;
  await http().patch(`/character-drafts/${id}`).send({ choices });
  const options = await http().get(`/character-drafts/${id}/options`);
  if (options.status === 200) {
    const equipment = (options.body.equipmentChoices as unknown[]).map(() => 0);
    await http().patch(`/character-drafts/${id}`).send({ choices: { equipment } });
  }
  return id;
}

/** Creates the reference character directly and returns its id. */
export async function createWizard(testApp: TestApp, overrides: object = {}): Promise<string> {
  const draftId = await draftWith(testApp, { ...WIZARD_CHOICES, ...overrides });
  const response = await testApp.http().post(`/character-drafts/${draftId}/character`);
  return response.body.id as string;
}
