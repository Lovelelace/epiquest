import { describe, expect, it } from "vitest";
import {
  addMonster,
  creatureCount,
  loadEncounters,
  newEncounter,
  setCount,
  totalXp,
} from "./encounters";

const goblin = { slug: "goblin", name: "Goblin", challengeRating: 0.25, xp: 50 };
const ogre = { slug: "ogre", name: "Ogre", challengeRating: 2, xp: 450 };

describe("encounters", () => {
  it("adds monsters, grouping the same monster on one line", () => {
    let encounter = newEncounter("e1", 1);
    encounter = addMonster(addMonster(addMonster(encounter, goblin), goblin), ogre);
    expect(encounter.monsters.map((line) => [line.slug, line.count])).toEqual([
      ["goblin", 2],
      ["ogre", 1],
    ]);
    expect(totalXp(encounter)).toBe(550);
    expect(creatureCount(encounter)).toBe(3);
  });

  it("keeps an encounter to 20 creatures and removes a line set to 0", () => {
    let encounter = addMonster(addMonster(newEncounter("e1", 1), goblin), ogre);
    encounter = setCount(encounter, "goblin", 50);
    expect(creatureCount(encounter)).toBe(20);
    expect(addMonster(encounter, ogre)).toBe(encounter);
    encounter = setCount(encounter, "ogre", 0);
    expect(encounter.monsters.map((line) => line.slug)).toEqual(["goblin"]);
  });

  it("drops unreadable saved data instead of breaking", () => {
    const valid = addMonster(newEncounter("e1", 1), goblin);
    expect(loadEncounters(JSON.stringify([valid, { id: 3 }]))).toEqual([valid]);
    expect(loadEncounters("not json")).toEqual([]);
    expect(loadEncounters(null)).toEqual([]);
  });
});
