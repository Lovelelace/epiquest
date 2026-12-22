import type { DieKind } from "@epiquest/rules";
import { dieGeometry } from "./die-geometry";

describe("Die geometry", () => {
  it.each<[DieKind, number]>([
    [4, 4],
    [6, 12],
    [8, 8],
    [10, 20],
    [12, 36],
    [20, 20],
  ])("cuts a d%s into %i triangles, with its numbers just above its faces", (kind, triangles) => {
    const { body, numbers } = dieGeometry(kind);
    expect(body.getAttribute("position").count).toBe(triangles * 3);
    body.computeBoundingSphere();
    numbers.computeBoundingSphere();
    expect(numbers.getAttribute("position").count).toBeGreaterThan(0);
    expect(numbers.boundingSphere!.radius).toBeLessThan(body.boundingSphere!.radius * 1.05);
  });
});
