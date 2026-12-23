/**
 * Shapes of the 3D dice trays' dice, their face numbering and their symmetries.
 *
 * A roll's result comes from the server. The tray first computes the dice trajectories, checks
 * which face ends up on top, then rotates the die's numbering (by one of its symmetries) so that
 * this face shows the rolled value. The die stays a real die: every face has a different number,
 * and opposite faces keep their usual sum (7 for a d6, 21 for a d20…).
 *
 * This module depends on neither three.js nor the physics engine: the web and mobile trays both
 * use it, and it is tested on its own.
 */

import type { DieKind } from "./palette.js";

export type Vec3 = readonly [number, number, number];
/** Quaternion `[x, y, z, w]`, as in the physics engine and three.js. */
export type Quat = readonly [number, number, number, number];

export type DieShape = 4 | 6 | 8 | 10 | 12 | 20;

export interface Face {
  /** Vertex indices, counterclockwise as seen from outside. */
  vertices: number[];
  center: Vec3;
  /** Outward normal, of length 1. */
  normal: Vec3;
  /** Distance from the face center to its nearest edge: used to size the numbers. */
  inradius: number;
}

export interface Polyhedron {
  vertices: Vec3[];
  faces: Face[];
}

/** Rotation that leaves the die unchanged, and how it permutes its faces and vertices. */
export interface Symmetry {
  /** `faces[i]`: face that face `i` moves to. */
  faces: number[];
  /** `vertices[i]`: vertex that vertex `i` moves to. */
  vertices: number[];
}

const EPSILON = 1e-6;

/** Radius of each die (distance from center to vertices), in tray units. */
const RADIUS: Record<DieShape, number> = { 4: 1.3, 6: 1, 8: 1.08, 10: 1, 12: 1.08, 20: 1.12 };

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const normalize = (a: Vec3): Vec3 => scale(a, 1 / length(a));
const close = (a: Vec3, b: Vec3, epsilon = EPSILON): boolean => length(sub(a, b)) < epsilon;

/** Rotates `v` by the quaternion `q`. */
export function rotate(q: Quat, v: Vec3): Vec3 {
  const [x, y, z, w] = q;
  const u: Vec3 = [x, y, z];
  const t = scale(cross(u, v), 2);
  const c = cross(u, t);
  return [v[0] + w * t[0] + c[0], v[1] + w * t[1] + c[1], v[2] + w * t[2] + c[2]];
}

function rawVertices(shape: DieShape): Vec3[] {
  const phi = (1 + Math.sqrt(5)) / 2;
  const signs = [1, -1];
  const out: Vec3[] = [];
  switch (shape) {
    case 4:
      return [
        [1, 1, 1],
        [-1, -1, 1],
        [-1, 1, -1],
        [1, -1, -1],
      ];
    case 6:
      for (const x of signs) for (const y of signs) for (const z of signs) out.push([x, y, z]);
      return out;
    case 8:
      for (const s of signs) out.push([s, 0, 0], [0, s, 0], [0, 0, s]);
      return out;
    case 10: {
      // Pentagonal trapezohedron: two poles and ten zigzag vertices. The pole height makes each
      // face (a kite) perfectly flat.
      const a = 0.105;
      const c = Math.cos(Math.PI / 5);
      const h = (a * (1 + c)) / (1 - c);
      for (let i = 0; i < 10; i += 1) {
        const angle = (i * Math.PI) / 5;
        out.push([Math.cos(angle), i % 2 === 0 ? a : -a, Math.sin(angle)]);
      }
      out.push([0, h, 0], [0, -h, 0]);
      return out;
    }
    case 12:
      for (const x of signs) for (const y of signs) for (const z of signs) out.push([x, y, z]);
      for (const s of signs) {
        for (const t of signs) {
          out.push([0, s / phi, t * phi], [s / phi, t * phi, 0], [s * phi, 0, t / phi]);
        }
      }
      return out;
    case 20:
      for (const s of signs) {
        for (const t of signs) out.push([0, s, t * phi], [s, t * phi, 0], [s * phi, 0, t]);
      }
      return out;
  }
}

/**
 * Convex hull of a small point cloud: every plane through three vertices that leaves all the
 * others on the same side holds a face. Fast enough for 20 vertices.
 */
function hullFaces(vertices: Vec3[]): Face[] {
  const faces: Face[] = [];
  const n = vertices.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      for (let k = j + 1; k < n; k += 1) {
        const a = vertices[i]!;
        const raw = cross(sub(vertices[j]!, a), sub(vertices[k]!, a));
        if (length(raw) < EPSILON) continue;
        let normal = normalize(raw);
        let above = 0;
        let below = 0;
        const onPlane: number[] = [];
        vertices.forEach((v, index) => {
          const d = dot(sub(v, a), normal);
          if (d > EPSILON) above += 1;
          else if (d < -EPSILON) below += 1;
          else onPlane.push(index);
        });
        if (above > 0 && below > 0) continue;
        if (above > 0) normal = scale(normal, -1);
        if (faces.some((face) => close(face.normal, normal))) continue;
        faces.push(makeFace(vertices, onPlane, normal));
      }
    }
  }
  return faces;
}

function makeFace(vertices: Vec3[], indices: number[], normal: Vec3): Face {
  const center = scale(
    indices.reduce<Vec3>(
      (sum, index) => {
        const v = vertices[index]!;
        return [sum[0] + v[0], sum[1] + v[1], sum[2] + v[2]];
      },
      [0, 0, 0],
    ),
    1 / indices.length,
  );
  const u = normalize(sub(vertices[indices[0]!]!, center));
  const w = cross(normal, u);
  const angle = (index: number) => {
    const d = sub(vertices[index]!, center);
    return Math.atan2(dot(d, w), dot(d, u));
  };
  const ordered = [...indices].sort((a, b) => angle(a) - angle(b));
  let inradius = Infinity;
  ordered.forEach((index, position) => {
    const a = vertices[index]!;
    const b = vertices[ordered[(position + 1) % ordered.length]!]!;
    const edge = normalize(sub(b, a));
    const toCenter = sub(center, a);
    inradius = Math.min(inradius, length(sub(toCenter, scale(edge, dot(toCenter, edge)))));
  });
  return { vertices: ordered, center, normal, inradius };
}

/** Fixed face order: top to bottom, then by angle. The same for every client. */
function sortFaces(faces: Face[]): Face[] {
  const key = (face: Face) => [
    -Math.round(face.normal[1] * 1e4),
    Math.round(Math.atan2(face.normal[2], face.normal[0]) * 1e4),
  ];
  return [...faces].sort((a, b) => {
    const [a1, a2] = key(a);
    const [b1, b2] = key(b);
    return a1! - b1! || a2! - b2!;
  });
}

const polyhedra = new Map<DieShape, Polyhedron>();

/** Shape of a die, centered on the origin. Computed once, then cached. */
export function polyhedron(shape: DieShape): Polyhedron {
  const cached = polyhedra.get(shape);
  if (cached) return cached;
  const raw = rawVertices(shape);
  const radius = Math.max(...raw.map(length));
  const vertices = raw.map((v) => scale(v, RADIUS[shape] / radius));
  const result = { vertices, faces: sortFaces(hullFaces(vertices)) };
  polyhedra.set(shape, result);
  return result;
}

export function shapeOf(kind: DieKind): DieShape {
  return kind === "pct" ? 10 : kind;
}

/** The d4 is read at its top vertex; the other dice, at their top face. */
export function readsVertex(kind: DieKind): boolean {
  return kind === 4;
}

const symmetryCache = new Map<DieShape, Symmetry[]>();

/**
 * All rotations that leave the die unchanged: map face 0 and one of its vertices onto every face
 * and each of its vertices, and keep the rotations that map every vertex onto a vertex.
 */
export function symmetries(shape: DieShape): Symmetry[] {
  const cached = symmetryCache.get(shape);
  if (cached) return cached;
  const { vertices, faces } = polyhedron(shape);
  const frame = (face: Face, vertex: number): Vec3[] => {
    const u = normalize(sub(vertices[vertex]!, face.center));
    return [u, cross(face.normal, u), face.normal];
  };
  const source = faces[0]!;
  const sourceFrame = frame(source, source.vertices[0]!);
  const found: Symmetry[] = [];
  for (const target of faces) {
    if (target.vertices.length !== source.vertices.length) continue;
    for (const vertex of target.vertices) {
      const targetFrame = frame(target, vertex);
      // Rotation that maps the source frame onto the target frame.
      const apply = (v: Vec3): Vec3 => {
        const coords = sourceFrame.map((axis) => dot(v, axis));
        return [0, 1, 2].map((c) =>
          targetFrame.reduce((sum, axis, i) => sum + axis[c]! * coords[i]!, 0),
        ) as unknown as Vec3;
      };
      const vertexMap = vertices.map((v) => {
        const image = apply(v);
        return vertices.findIndex((w) => close(w, image, 1e-4));
      });
      if (vertexMap.includes(-1)) continue;
      const faceMap = faces.map((face) => {
        const image = apply(face.normal);
        return faces.findIndex((other) => close(other.normal, image, 1e-4));
      });
      found.push({ faces: faceMap, vertices: vertexMap });
    }
  }
  symmetryCache.set(shape, found);
  return found;
}

function text(kind: DieKind, value: number): string {
  if (kind === "pct") return String(value).padStart(2, "0");
  return String(value);
}

/** Numbers the die carries in its reference position (per face, or per vertex for the d4). */
export function standardLabels(kind: DieKind): string[] {
  const shape = shapeOf(kind);
  const { vertices, faces } = polyhedron(shape);
  if (readsVertex(kind)) return vertices.map((_, index) => String(index + 1));
  // Die values, smallest to largest: 1..n, 0..9 for a d10, 00..90 for the tens.
  const values =
    kind === "pct"
      ? Array.from({ length: 10 }, (_, i) => i * 10)
      : kind === 10
        ? Array.from({ length: 10 }, (_, i) => i)
        : Array.from({ length: shape }, (_, i) => i + 1);
  const labels: string[] = new Array<string>(faces.length);
  let low = 0;
  let high = values.length - 1;
  // Each pair of opposite faces gets the smallest and largest remaining values.
  faces.forEach((face, index) => {
    if (labels[index] !== undefined) return;
    const opposite = faces.findIndex((other) => close(other.normal, scale(face.normal, -1), 1e-4));
    labels[index] = text(kind, values[low]!);
    labels[opposite] = text(kind, values[high]!);
    low += 1;
    high -= 1;
  });
  return labels;
}

/**
 * Face (or vertex, for the d4) facing up when the die has orientation `q`, and how flat it is
 * (1: perfectly flat).
 */
export function upward(kind: DieKind, q: Quat): { index: number; alignment: number } {
  const { vertices, faces } = polyhedron(shapeOf(kind));
  const directions = readsVertex(kind) ? vertices.map(normalize) : faces.map((face) => face.normal);
  let index = 0;
  let alignment = -Infinity;
  directions.forEach((direction, i) => {
    const y = rotate(q, direction)[1];
    if (y > alignment) {
      alignment = y;
      index = i;
    }
  });
  return { index, alignment };
}

/**
 * Die numbering so that `label` is on top, at position `top` (face, or vertex for the d4).
 *
 * It is the reference numbering rotated by one of the die's symmetries: the result is a normal die
 * whose faces all carry different numbers. `pick` chooses among the possible symmetries (the first
 * by default), so that two identical rolls don't always show the same neighboring faces.
 *
 * @throws Error if `label` does not exist on this die.
 */
export function labelsShowing(
  kind: DieKind,
  top: number,
  label: string,
  pick: (count: number) => number = () => 0,
): string[] {
  const standard = standardLabels(kind);
  const source = standard.indexOf(label);
  if (source === -1) throw new Error(`Die ${String(kind)} has no "${label}" face.`);
  const vertexBased = readsVertex(kind);
  const candidates = symmetries(shapeOf(kind)).filter(
    (symmetry) => (vertexBased ? symmetry.vertices : symmetry.faces)[source] === top,
  );
  const chosen = candidates[Math.min(candidates.length - 1, Math.max(0, pick(candidates.length)))]!;
  const map = vertexBased ? chosen.vertices : chosen.faces;
  const labels = new Array<string>(standard.length);
  standard.forEach((value, index) => {
    labels[map[index]!] = value;
  });
  return labels;
}

/** Product of two quaternions: rotates by `b`, then by `a`. */
export function multiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/** Shortest rotation that turns the unit vector `from` to `to`. */
function turn(from: Vec3, to: Vec3): Quat {
  const w = 1 + dot(from, to);
  if (w < EPSILON) {
    // Opposite vectors: half a turn around any perpendicular axis.
    const axis = normalize(cross(from, Math.abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
    return [axis[0], axis[1], axis[2], 0];
  }
  const [x, y, z] = cross(from, to);
  const k = 1 / Math.hypot(x, y, z, w);
  return [x * k, y * k, z * k, w * k];
}

/**
 * Rotations that bring `label` to the place of face `top` (or vertex, for the d4) and leave the
 * die's outline unchanged. Turning a die by one of them before a recorded motion makes that
 * motion end on `label`, without renumbering the die.
 *
 * @throws Error if `label` does not exist on this die.
 */
export function rotationsShowing(kind: DieKind, top: number, label: string): Quat[] {
  const source = standardLabels(kind).indexOf(label);
  if (source === -1) throw new Error(`Die ${String(kind)} has no "${label}" face.`);
  const { vertices } = polyhedron(shapeOf(kind));
  const a = normalize(vertices[0]!);
  // A second vertex that is not aligned with the first one and the center.
  const second = vertices.findIndex((v) => length(cross(a, normalize(v))) > 0.1);
  return symmetries(shapeOf(kind))
    .filter((s) => (readsVertex(kind) ? s.vertices : s.faces)[source] === top)
    .map(({ vertices: map }) => {
      const first = turn(a, normalize(vertices[map[0]!]!));
      // Then around the first vertex's axis, until the second one is in place too.
      const axis = normalize(vertices[map[0]!]!);
      const flat = (v: Vec3) => normalize(sub(v, scale(axis, dot(v, axis))));
      const from = flat(rotate(first, vertices[second]!));
      const to = flat(vertices[map[second]!]!);
      const angle = Math.atan2(dot(cross(from, to), axis), dot(from, to)) / 2;
      const k = Math.sin(angle);
      return multiply([axis[0] * k, axis[1] * k, axis[2] * k, Math.cos(angle)], first);
    });
}

/**
 * Where the top of the number points on a face: a vertex, or the middle of an edge for a d6. On a
 * d10, the pole of the die, its farthest vertex.
 */
export function faceUp(kind: DieKind, faceIndex: number): Vec3 {
  const shape = shapeOf(kind);
  const { vertices, faces } = polyhedron(shape);
  const face = faces[faceIndex]!;
  const toward = face.vertices.map((index) => sub(vertices[index]!, face.center));
  if (shape === 6)
    return normalize([
      toward[0]![0] + toward[1]![0],
      toward[0]![1] + toward[1]![1],
      toward[0]![2] + toward[1]![2],
    ]);
  if (shape === 10) return normalize(toward.reduce((a, b) => (length(b) > length(a) ? b : a)));
  return normalize(toward[0]!);
}
