// @vitest-environment node
import { describe, expect, it } from "vitest";
import { upward, type DieKind } from "./polyhedra";
import { FRAME_STRIDE, TRAY, finalQuaternion, simulate } from "./simulate";

const ALL: DieKind[] = [4, 6, 8, 10, 12, 20, "pct", 10, 20, 6];

describe("simulate", () => {
  it("donne le même mouvement pour la même graine", () => {
    const a = simulate({ kinds: ALL, mode: "throw", seed: 42 });
    const b = simulate({ kinds: ALL, mode: "throw", seed: 42 });
    expect(a.frameCount).toBe(b.frameCount);
    expect(a.tops).toEqual(b.tops);
    expect(a.frames).toEqual(b.frames);
  });

  it("arrête les dés dans le plateau, la face du haut à plat", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const result = simulate({ kinds: ALL, mode: "throw", seed });
      expect(result.frames).toHaveLength(result.frameCount * ALL.length * FRAME_STRIDE);
      ALL.forEach((kind, i) => {
        const end = upward(kind, finalQuaternion(result, i, ALL.length));
        expect(end.index).toBe(result.tops[i]);
        const last = ((result.frameCount - 1) * ALL.length + i) * FRAME_STRIDE;
        expect(Math.abs(result.frames[last]!)).toBeLessThan(TRAY.width / 2);
        expect(Math.abs(result.frames[last + 2]!)).toBeLessThan(TRAY.depth / 2);
        expect(result.frames[last + 1]!).toBeGreaterThan(0);
      });
      const tilted = ALL.filter(
        (kind, i) => upward(kind, finalQuaternion(result, i, ALL.length)).alignment < 0.97,
      );
      expect(tilted.length).toBeLessThanOrEqual(1);
    }
  });

  it("pose les dés sans les lancer", () => {
    const result = simulate({ kinds: [6, 20], mode: "drop", seed: 7 });
    expect(result.frameCount).toBeGreaterThan(20);
    expect(result.frameCount).toBeLessThan(400);
    expect(result.tops).toHaveLength(2);
  });

  it("note les chocs contre le tapis et le bois, dans l'ordre des images", () => {
    const result = simulate({ kinds: ALL, mode: "throw", seed: 3 });
    const surfaces = new Set(result.impacts.map((impact) => impact.surface));
    expect(surfaces.has("felt")).toBe(true);
    expect(surfaces.has("wood")).toBe(true);
    const frames = result.impacts.map((impact) => impact.frame);
    expect(frames).toEqual([...frames].sort((a, b) => a - b));
    expect(Math.max(...frames)).toBeLessThan(result.frameCount);
    expect(result.impacts.every((impact) => impact.speed >= 0.8)).toBe(true);
    expect(simulate({ kinds: ALL, mode: "throw", seed: 3 }).impacts).toEqual(result.impacts);
  });

  it("fait tomber les dés posés sur le tapis seulement", () => {
    const { impacts } = simulate({ kinds: [6, 20], mode: "drop", seed: 3 });
    expect(impacts.length).toBeGreaterThan(0);
    expect(impacts.every((impact) => impact.surface === "felt")).toBe(true);
  });

  it("ne fait rien sans dé", () => {
    const empty = simulate({ kinds: [], mode: "throw", seed: 1 });
    expect(empty.tops).toEqual([]);
    expect(empty.impacts).toEqual([]);
  });
});
