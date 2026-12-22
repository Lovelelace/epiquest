import {
  type DieKind,
  faceUp,
  multiply,
  readsVertex,
  rotate,
  standardLabels,
  upward,
} from "@epiquest/rules";
import { trayLayout } from "./layout";
import { poseAt, rotationFor, throwSeconds, throwsOf } from "./throws";

const KINDS: DieKind[] = [4, 6, 8, 10, 12, 20, "pct"];

describe("Recorded throws", () => {
  it.each(KINDS)("a d%s ends flat on any number, upright for the player", (kind) => {
    const labels = standardLabels(kind);
    for (const thrown of throwsOf(kind)) {
      for (const label of labels) {
        const turned = rotationFor(kind, thrown, label);
        const end = multiply(poseAt(thrown, throwSeconds(thrown)).rotation, turned);
        const { index, alignment } = upward(kind, end);
        expect(labels[index]).toBe(label);
        expect(alignment).toBeGreaterThan(0.99);
        if (!readsVertex(kind)) expect(rotate(end, faceUp(kind, index))[2]).toBeLessThan(-0.9);
      }
    }
  });

  it("comes to rest at its place and stays there", () => {
    for (const thrown of KINDS.flatMap(throwsOf)) {
      const { position } = poseAt(thrown, throwSeconds(thrown) + 5);
      expect(position[0]).toBeCloseTo(0);
      expect(position[2]).toBeCloseTo(0);
    }
  });
});

describe("Tray layout", () => {
  it.each([1, 2, 3, 6, 7, 12, 24])("keeps %i dice apart and inside the rim", (count) => {
    const { width, depth, places } = trayLayout(count);
    expect(places).toHaveLength(count);
    places.forEach((a, i) => {
      expect(Math.abs(a.x)).toBeLessThan(width / 2 - 1.2);
      expect(Math.abs(a.z)).toBeLessThan(depth / 2 - 1.2);
      for (const b of places.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2.4);
      }
    });
  });
});
