// @vitest-environment node
import { describe, expect, it } from "vitest";
import { labelForValue, type DieKind } from "./palette.js";
import {
  faceUp,
  labelsShowing,
  polyhedron,
  readsVertex,
  rotate,
  rotationsShowing,
  shapeOf,
  standardLabels,
  symmetries,
  upward,
  type DieShape,
} from "./polyhedra.js";

const SHAPES: DieShape[] = [4, 6, 8, 10, 12, 20];
const KINDS: DieKind[] = [4, 6, 8, 10, 12, 20, "pct"];

/** Number of faces, vertices and rotations of each die. */
const EXPECTED: Record<DieShape, { faces: number; vertices: number; rotations: number }> = {
  4: { faces: 4, vertices: 4, rotations: 12 },
  6: { faces: 6, vertices: 8, rotations: 24 },
  8: { faces: 8, vertices: 6, rotations: 24 },
  10: { faces: 10, vertices: 12, rotations: 10 },
  12: { faces: 12, vertices: 20, rotations: 60 },
  20: { faces: 20, vertices: 12, rotations: 60 },
};

function opposite(shape: DieShape, face: number): number {
  const { faces } = polyhedron(shape);
  const n = faces[face]!.normal;
  return faces.findIndex(
    (other) =>
      Math.hypot(other.normal[0] + n[0], other.normal[1] + n[1], other.normal[2] + n[2]) < 1e-4,
  );
}

describe("polyhedron", () => {
  it.each(SHAPES)("d%i has the right number of faces and vertices", (shape) => {
    const { faces, vertices } = polyhedron(shape);
    expect(faces).toHaveLength(EXPECTED[shape].faces);
    expect(vertices).toHaveLength(EXPECTED[shape].vertices);
  });

  it.each(SHAPES)("d%i has all its rotations, each permuting its faces", (shape) => {
    const found = symmetries(shape);
    expect(found).toHaveLength(EXPECTED[shape].rotations);
    for (const symmetry of found) {
      expect(new Set(symmetry.faces).size).toBe(EXPECTED[shape].faces);
      expect(new Set(symmetry.vertices).size).toBe(EXPECTED[shape].vertices);
    }
  });
});

describe("standardLabels", () => {
  it.each(KINDS)("die %s carries each value exactly once", (kind) => {
    const labels = standardLabels(kind);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it.each([
    [6, 7],
    [8, 9],
    [12, 13],
    [20, 21],
    [10, 9],
    ["pct", 90],
  ] as const)("opposite faces of die %s add up to %i", (kind, sum) => {
    const labels = standardLabels(kind);
    labels.forEach((label, face) => {
      expect(Number(label) + Number(labels[opposite(shapeOf(kind), face)])).toBe(sum);
    });
  });
});

describe("labelsShowing", () => {
  it.each(KINDS)("die %s can show each value on each face, without duplicates", (kind) => {
    const standard = standardLabels(kind);
    for (let top = 0; top < standard.length; top += 1) {
      for (const label of standard) {
        const labels = labelsShowing(kind, top, label);
        expect(labels[top]).toBe(label);
        expect([...labels].sort()).toEqual([...standard].sort());
      }
    }
  });

  it("keeps the opposite-face sums of the d20", () => {
    const labels = labelsShowing(20, 7, "20");
    labels.forEach((label, face) => {
      expect(Number(label) + Number(labels[opposite(20, face)])).toBe(21);
    });
  });

  it("offers several numberings for the same face", () => {
    const counts: number[] = [];
    labelsShowing(20, 0, "17", (count) => {
      counts.push(count);
      return count - 1;
    });
    expect(counts).toEqual([3]);
    expect(labelsShowing(20, 0, "17", () => 2)).not.toEqual(labelsShowing(20, 0, "17", () => 0));
  });

  it("rejects a value the die does not have", () => {
    expect(() => labelsShowing(6, 0, "7")).toThrow('has no "7" face');
  });
});

describe("labelForValue", () => {
  it.each([
    ["pct", 100, "00"],
    ["pct", 37, "30"],
    ["pct", 5, "00"],
    [10, 37, "7"],
    [10, 10, "0"],
    [10, 100, "0"],
    [20, 20, "20"],
  ] as const)('die %s shows %i as "%s"', (kind, value, label) => {
    expect(labelForValue(kind, value)).toBe(label);
  });
});

describe("upward", () => {
  it("finds the top face without rotation", () => {
    const { faces } = polyhedron(6);
    const top = faces.findIndex((face) => face.normal[1] > 0.99);
    expect(upward(6, [0, 0, 0, 1])).toEqual({ index: top, alignment: expect.closeTo(1, 6) });
  });

  it("reads the d4 at its top vertex", () => {
    expect(readsVertex(4)).toBe(true);
    // A rotation that brings vertex (1, 1, 1) to the top.
    const axis = [-1 / Math.SQRT2, 0, 1 / Math.SQRT2];
    const angle = Math.acos(1 / Math.sqrt(3));
    const s = Math.sin(angle / 2);
    const q = [axis[0]! * s, axis[1]! * s, axis[2]! * s, Math.cos(angle / 2)] as const;
    expect(upward(4, q)).toEqual({ index: 0, alignment: expect.closeTo(1, 6) });
  });
});

describe("rotationsShowing", () => {
  const kinds: DieKind[] = [4, 6, 8, 10, 12, 20, "pct"];

  it.each(kinds)("brings any number of a d%s to the top, without changing its outline", (kind) => {
    const { vertices, faces } = polyhedron(shapeOf(kind));
    const labels = standardLabels(kind);
    const places = readsVertex(kind) ? vertices : faces.map((face) => face.normal);
    for (const label of labels) {
      for (let top = 0; top < labels.length; top++) {
        const rotations = rotationsShowing(kind, top, label);
        expect(rotations.length).toBeGreaterThan(0);
        for (const q of rotations) {
          rotate(q, places[labels.indexOf(label)]!).forEach((value, axis) =>
            expect(value).toBeCloseTo(places[top]![axis]!, 4),
          );
          const [x, y, z] = rotate(q, vertices[1]!);
          expect(vertices.some((v) => Math.hypot(v[0] - x, v[1] - y, v[2] - z) < 1e-4)).toBe(true);
        }
      }
    }
  });
});

describe("faceUp", () => {
  it("lies in the plane of the face", () => {
    for (const kind of KINDS) {
      polyhedron(shapeOf(kind)).faces.forEach((face, index) => {
        const up = faceUp(kind, index);
        const dot = up[0] * face.normal[0] + up[1] * face.normal[1] + up[2] * face.normal[2];
        expect(dot).toBeCloseTo(0);
        expect(Math.hypot(...up)).toBeCloseTo(1);
      });
    }
  });
});
