import { describe, expect, it } from "vitest";
import {
  attackReasons,
  combineRollModes,
  immobilizedBy,
  isAutomaticCritical,
  saveEffect,
} from "./conditions.js";

describe("attackReasons", () => {
  it("gives disadvantage to a poisoned or prone attacker", () => {
    expect(attackReasons(["poisoned", "prone"], [], 5)).toEqual([
      { effect: "disadvantage", reason: "attacker poisoned" },
      { effect: "disadvantage", reason: "attacker prone" },
    ]);
  });

  it("gives advantage against a restrained or stunned target", () => {
    expect(attackReasons([], ["restrained"], 30)).toEqual([
      { effect: "advantage", reason: "target restrained" },
    ]);
  });

  it("treats a prone target by distance: advantage within 5 feet, disadvantage beyond", () => {
    expect(attackReasons([], ["prone"], 5)[0]?.effect).toBe("advantage");
    expect(attackReasons([], ["prone"], 10)[0]?.effect).toBe("disadvantage");
  });

  it("follows invisibility both ways", () => {
    expect(attackReasons(["invisible"], ["invisible"], 5).map((item) => item.effect)).toEqual([
      "advantage",
      "disadvantage",
    ]);
  });
});

describe("combineRollModes", () => {
  it("cancels advantage and disadvantage, however many of each", () => {
    const reasons = attackReasons(["poisoned", "prone"], ["stunned"], 5);
    expect(combineRollModes("normal", reasons)).toBe("normal");
  });

  it("counts the GM's choice as one more source", () => {
    expect(combineRollModes("advantage", [])).toBe("advantage");
    expect(combineRollModes("advantage", attackReasons(["poisoned"], [], 5))).toBe("normal");
    expect(combineRollModes("normal", attackReasons([], ["paralyzed"], 5))).toBe("advantage");
  });
});

describe("isAutomaticCritical", () => {
  it("makes a hit on a paralyzed or unconscious target from within 5 feet critical", () => {
    expect(isAutomaticCritical(["unconscious"], 5)).toBe(true);
    expect(isAutomaticCritical(["paralyzed"], 10)).toBe(false);
    expect(isAutomaticCritical(["stunned"], 5)).toBe(false);
  });
});

describe("saveEffect", () => {
  it("fails Strength and Dexterity saves of a stunned creature, not the others", () => {
    expect(saveEffect(["stunned"], "dex")).toEqual({ type: "fail", reason: "stunned" });
    expect(saveEffect(["stunned"], "wis")).toEqual({ type: "roll", mode: "normal", reasons: [] });
  });

  it("gives disadvantage on Dexterity saves to a restrained creature", () => {
    expect(saveEffect(["restrained"], "dex")).toMatchObject({ type: "roll", mode: "disadvantage" });
    expect(saveEffect(["restrained"], "str")).toMatchObject({ mode: "normal" });
  });
});

describe("immobilizedBy", () => {
  it("names the condition that leaves no movement, or 0 hit points", () => {
    expect(immobilizedBy(["prone", "grappled"], 10)).toBe("grappled");
    expect(immobilizedBy(["unconscious"], 0)).toBe("unconscious");
    expect(immobilizedBy([], 0)).toBe("0 hit points");
  });

  it("lets an incapacitated, prone or exhausted creature move, and an object without HP", () => {
    expect(immobilizedBy(["incapacitated", "prone", "exhaustion"], 5)).toBeNull();
    expect(immobilizedBy([], null)).toBeNull();
  });
});
