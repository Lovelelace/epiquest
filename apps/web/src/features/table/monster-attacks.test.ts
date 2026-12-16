import { describe, expect, it } from "vitest";
import { monsterAttacks, monsterSaves, monsterWalkSpeed } from "./monster-attacks";

describe("monsterAttacks", () => {
  it("keeps the actions with an attack bonus and damage dice", () => {
    expect(
      monsterAttacks({
        actions: [
          { name: "Multiattack", desc: "Two attacks." },
          {
            name: "Bite",
            attack_bonus: 4,
            damage: [{ damage_dice: "2d4+2", damage_type: { name: "Piercing" } }],
          },
          {
            name: "Claw",
            attack_bonus: 6,
            damage: [
              { damage_dice: "1d8+4", damage_type: { name: "Slashing" } },
              { damage_dice: "1d6", damage_type: { name: "Fire" } },
            ],
          },
          { name: "Breath", damage: [{ damage_dice: "8d6" }] },
        ],
      }),
    ).toEqual([
      { name: "Bite", attackBonus: 4, damage: "2d4 + 2", damageType: "piercing" },
      { name: "Claw", attackBonus: 6, damage: "1d8 + 4 + 1d6", damageType: "slashing" },
    ]);
  });

  it("copes with a monster without actions", () => {
    expect(monsterAttacks({})).toEqual([]);
  });
});

describe("monsterSaves", () => {
  it("takes the proficient saves from the stat block and the modifiers otherwise", () => {
    expect(
      monsterSaves({
        strength: 27,
        dexterity: 10,
        constitution: 25,
        intelligence: 16,
        wisdom: 13,
        charisma: 21,
        proficiencies: [
          { value: 6, proficiency: { index: "saving-throw-dex" } },
          { value: 13, proficiency: { index: "saving-throw-con" } },
          { value: 4, proficiency: { index: "skill-perception" } },
        ],
      }),
    ).toEqual({ str: 8, dex: 6, con: 13, int: 3, wis: 1, cha: 5 });
  });
});

describe("monsterWalkSpeed", () => {
  it("reads the walking speed, down to a whole cell", () => {
    expect(monsterWalkSpeed({ speed: { walk: "30 ft.", fly: "60 ft." } })).toBe(30);
    expect(monsterWalkSpeed({ speed: { walk: "12 ft." } })).toBe(10);
  });

  it("gives 30 ft to a stat block without a walking speed", () => {
    expect(monsterWalkSpeed({ speed: { fly: "60 ft." } })).toBe(30);
    expect(monsterWalkSpeed({})).toBe(30);
  });
});
