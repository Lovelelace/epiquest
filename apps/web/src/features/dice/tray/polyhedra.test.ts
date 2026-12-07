// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  labelForValue,
  labelsShowing,
  polyhedron,
  readsVertex,
  shapeOf,
  standardLabels,
  symmetries,
  upward,
  type DieKind,
  type DieShape,
} from "./polyhedra";

const SHAPES: DieShape[] = [4, 6, 8, 10, 12, 20];
const KINDS: DieKind[] = [4, 6, 8, 10, 12, 20, "pct"];

/** Nombre de faces, de sommets et de rotations de chaque dé. */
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
  it.each(SHAPES)("d%i a le bon nombre de faces et de sommets", (shape) => {
    const { faces, vertices } = polyhedron(shape);
    expect(faces).toHaveLength(EXPECTED[shape].faces);
    expect(vertices).toHaveLength(EXPECTED[shape].vertices);
  });

  it.each(SHAPES)("d%i a toutes ses rotations, chacune échangeant ses faces", (shape) => {
    const found = symmetries(shape);
    expect(found).toHaveLength(EXPECTED[shape].rotations);
    for (const symmetry of found) {
      expect(new Set(symmetry.faces).size).toBe(EXPECTED[shape].faces);
      expect(new Set(symmetry.vertices).size).toBe(EXPECTED[shape].vertices);
    }
  });
});

describe("standardLabels", () => {
  it.each(KINDS)("le dé %s porte chaque valeur une seule fois", (kind) => {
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
  ] as const)("les faces opposées du dé %s font %i", (kind, sum) => {
    const labels = standardLabels(kind);
    labels.forEach((label, face) => {
      expect(Number(label) + Number(labels[opposite(shapeOf(kind), face)])).toBe(sum);
    });
  });
});

describe("labelsShowing", () => {
  it.each(KINDS)("le dé %s peut montrer chaque valeur sur chaque face, sans doublon", (kind) => {
    const standard = standardLabels(kind);
    for (let top = 0; top < standard.length; top += 1) {
      for (const label of standard) {
        const labels = labelsShowing(kind, top, label);
        expect(labels[top]).toBe(label);
        expect([...labels].sort()).toEqual([...standard].sort());
      }
    }
  });

  it("garde la somme des faces opposées du d20", () => {
    const labels = labelsShowing(20, 7, "20");
    labels.forEach((label, face) => {
      expect(Number(label) + Number(labels[opposite(20, face)])).toBe(21);
    });
  });

  it("propose plusieurs numérotations pour une même face", () => {
    const counts: number[] = [];
    labelsShowing(20, 0, "17", (count) => {
      counts.push(count);
      return count - 1;
    });
    expect(counts).toEqual([3]);
    expect(labelsShowing(20, 0, "17", () => 2)).not.toEqual(labelsShowing(20, 0, "17", () => 0));
  });

  it("refuse une valeur absente du dé", () => {
    expect(() => labelsShowing(6, 0, "7")).toThrow("n'a pas de face « 7 »");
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
  ] as const)("le dé %s affiche %i comme « %s »", (kind, value, label) => {
    expect(labelForValue(kind, value)).toBe(label);
  });
});

describe("upward", () => {
  it("trouve la face du haut sans rotation", () => {
    const { faces } = polyhedron(6);
    const top = faces.findIndex((face) => face.normal[1] > 0.99);
    expect(upward(6, [0, 0, 0, 1])).toEqual({ index: top, alignment: expect.closeTo(1, 6) });
  });

  it("lit le d4 au sommet du haut", () => {
    expect(readsVertex(4)).toBe(true);
    // Une rotation qui amène le sommet (1, 1, 1) vers le haut.
    const axis = [-1 / Math.SQRT2, 0, 1 / Math.SQRT2];
    const angle = Math.acos(1 / Math.sqrt(3));
    const s = Math.sin(angle / 2);
    const q = [axis[0]! * s, axis[1]! * s, axis[2]! * s, Math.cos(angle / 2)] as const;
    expect(upward(4, q)).toEqual({ index: 0, alignment: expect.closeTo(1, 6) });
  });
});
