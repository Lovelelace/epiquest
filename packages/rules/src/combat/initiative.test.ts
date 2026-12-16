import { describe, expect, it } from "vitest";
import { initiativeOrder } from "./initiative.js";

describe("initiativeOrder", () => {
  it("puts the highest initiative first, keeps ties in joining order and missing ones last", () => {
    const order = initiativeOrder([
      { name: "a", initiative: 12 },
      { name: "b", initiative: null },
      { name: "c", initiative: 18 },
      { name: "d", initiative: 12 },
      { name: "e", initiative: -1 },
    ]);
    expect(order.map((combatant) => combatant.name)).toEqual(["c", "a", "d", "e", "b"]);
  });

  it("does not change the list it receives", () => {
    const combatants = [{ initiative: 1 }, { initiative: 2 }];
    initiativeOrder(combatants);
    expect(combatants[0]!.initiative).toBe(1);
  });
});
