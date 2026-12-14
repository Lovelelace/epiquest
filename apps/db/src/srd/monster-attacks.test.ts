import { actionEffectsSchema } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { convertMonsterAction, reportMonsterAttacks } from "./monster-attacks.js";
import { loadSrdSource } from "./source.js";

const source = loadSrdSource();

/** Converted action of an SRD monster. */
function convert(monster: string, action: string) {
  const found = source.monsters
    .find((candidate) => candidate.index === monster)
    ?.actions.find((candidate) => candidate.name === action);
  if (!found) throw new Error(`Action not found: ${monster} / ${action}`);
  return convertMonsterAction(found);
}

describe("convertMonsterAction", () => {
  it("converts a melee attack (goblin, scimitar)", () => {
    expect(convert("goblin", "Scimitar")).toMatchObject({
      conversion: "full",
      effects: {
        activation: "action",
        effects: [
          {
            type: "attack",
            kind: "melee_weapon",
            attackBonus: 4,
            reach: 5,
            onHit: [{ type: "damage", dice: "1d6+2", damageType: "slashing" }],
          },
        ],
      },
    });
  });

  it("converts a ranged attack with long range (goblin, shortbow)", () => {
    expect(convert("goblin", "Shortbow").effects?.effects[0]).toMatchObject({
      kind: "ranged_weapon",
      range: { normal: 80, long: 320 },
    });
  });

  it("converts a thrown weapon (guard, spear)", () => {
    expect(convert("guard", "Spear").effects?.effects[0]).toMatchObject({
      kind: "melee_or_ranged_weapon",
      reach: 5,
      range: { normal: 20, long: 60 },
    });
  });

  it("keeps all damage of a multi-damage attack (balor, longsword)", () => {
    const longsword = convert("balor", "Longsword");
    expect(longsword.effects?.effects[0]).toMatchObject({
      onHit: [
        { dice: "3d8+8", damageType: "slashing" },
        { dice: "3d8", damageType: "lightning" },
      ],
    });
  });

  it("flags an extra effect in the text as a partial conversion (ankheg, bite)", () => {
    expect(convert("ankheg", "Bite").conversion).toBe("partial");
  });

  it("accepts the zero reach of swarms", () => {
    expect(convert("swarm-of-rats", "Bites").effects?.effects[0]).toMatchObject({ reach: 0 });
  });

  it("does not add damage that depends on a saving throw to the hit", () => {
    const converted = convertMonsterAction({
      name: "Poisoned Bolt",
      desc: "Ranged Weapon Attack: +6 to hit, range 80/320 ft., one target. Hit: 7 (1d8 + 3) piercing damage, and the target must make a DC 15 Constitution saving throw, taking 24 (7d6) poison damage on a failed save.",
      attack_bonus: 6,
      damage: [
        { damage_dice: "1d8+3", damage_type: { index: "piercing" } },
        { damage_dice: "7d6", damage_type: { index: "poison" }, dc: { dc_value: 15 } },
      ],
    });
    expect(converted.conversion).toBe("partial");
    expect(converted.effects?.effects[0]).toMatchObject({
      onHit: [{ dice: "1d8+3", damageType: "piercing" }],
    });
  });

  it("keeps the first option of a damage choice, as a partial conversion (guard, spear)", () => {
    expect(convert("guard", "Spear")).toMatchObject({
      conversion: "partial",
      effects: { effects: [{ onHit: [{ dice: "1d6+1", damageType: "piercing" }] }] },
    });
  });

  it("leaves an action that is not an attack as text only (balor, multiattack)", () => {
    expect(convert("balor", "Multiattack")).toMatchObject({ conversion: "none", effects: null });
  });

  it("produces valid effects for every converted SRD attack", () => {
    for (const monster of source.monsters) {
      for (const action of monster.actions) {
        const { effects } = convertMonsterAction(action);
        if (effects) expect(actionEffectsSchema.safeParse(effects).success).toBe(true);
      }
    }
  });
});

describe("reportMonsterAttacks", () => {
  it("counts converted attacks and lists those that are not", () => {
    const report = reportMonsterAttacks(source.monsters);
    expect(report.attacks).toBe(534);
    expect(report.full + report.partial + report.unconverted.length).toBe(report.attacks);
    expect(report.unconverted.map((entry) => entry.action)).toContain("Ink Cloud");
    // Regression threshold: more than 90% of SRD attacks are converted.
    expect((report.full + report.partial) / report.attacks).toBeGreaterThan(0.9);
  });
});
