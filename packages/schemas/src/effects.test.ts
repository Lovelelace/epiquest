import { describe, expect, it } from "vitest";
import { actionEffectsSchema } from "./effects.js";
import { invalidActions, validActions } from "./fixtures/effects.js";

describe("actionEffectsSchema", () => {
  it.each(Object.entries(validActions))("accepts the example %s", (_name, action) => {
    expect(actionEffectsSchema.safeParse(action).success).toBe(true);
  });

  it.each(Object.entries(invalidActions))("rejects: %s", (_name, action) => {
    expect(actionEffectsSchema.safeParse(action).success).toBe(false);
  });

  it("applies default values", () => {
    const parsed = actionEffectsSchema.parse(validActions["goblin-scimitar"]);
    expect(parsed.requiresConcentration).toBe(false);
    expect(parsed.effects[0]).toMatchObject({ type: "attack", onMiss: [] });
  });

  it("covers every effect type in the valid examples", () => {
    const types = new Set(
      Object.values(validActions).flatMap((action) =>
        actionEffectsSchema
          .parse(action)
          .effects.flatMap((effect) => [
            effect.type,
            ...("onHit" in effect ? effect.onHit.map((e) => e.type) : []),
            ...("onFail" in effect ? effect.onFail.map((e) => e.type) : []),
          ]),
      ),
    );
    expect([...types].sort()).toEqual([
      "apply_condition",
      "attack",
      "damage",
      "healing",
      "modifier",
      "saving_throw",
    ]);
  });
});
