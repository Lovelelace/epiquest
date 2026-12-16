import { describe, expect, it } from "vitest";
import { gridDistance } from "./distance.js";

describe("gridDistance", () => {
  it("counts a diagonal step like a straight one", () => {
    expect(gridDistance({ column: 0, row: 0 }, { column: 3, row: 0 })).toBe(3);
    expect(gridDistance({ column: 0, row: 0 }, { column: 3, row: 3 })).toBe(3);
    expect(gridDistance({ column: 5, row: 1 }, { column: 1, row: 7 })).toBe(6);
    expect(gridDistance({ column: 2, row: 2 }, { column: 2, row: 2 })).toBe(0);
  });
});
