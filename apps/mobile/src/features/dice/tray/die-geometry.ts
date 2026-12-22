import {
  type DieKind,
  faceUp,
  polyhedron,
  readsVertex,
  shapeOf,
  standardLabels,
  type Vec3,
} from "@epiquest/rules";
import * as THREE from "three";
import digits from "./digits.json";

/** Gap between two digits, and above the bar under a 6 or a 9, as a share of their height. */
const GAP = 0.12;

/** Flat triangles of a number of height 1, centered. The 6 and the 9 are underlined. */
function numberTriangles(text: string): [number, number][] {
  const shapes = Array.from(text, (digit) => digits[Number(digit)]!);
  const width = shapes.reduce((sum, shape) => sum + shape.width, GAP * (shapes.length - 1));
  const out: [number, number][] = [];
  let left = -width / 2;
  for (const { width: own, points, triangles } of shapes) {
    for (const index of triangles) {
      out.push([points[index * 2]! + left + own / 2, points[index * 2 + 1]!]);
    }
    left += own + GAP;
  }
  if (text === "6" || text === "9") {
    const [top, bottom, half] = [-0.5 - GAP, -0.5 - 2 * GAP, 0.3];
    out.push([-half, bottom], [half, bottom], [half, top]);
    out.push([-half, bottom], [half, top], [-half, top]);
  }
  return out;
}

export interface DieGeometry {
  body: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
  /** Every number of the die, in one mesh. */
  numbers: THREE.BufferGeometry;
}

const geometryOf = (positions: number[]) =>
  new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );

/** Shape and numbers of a die, in its reference position. */
export function dieGeometry(kind: DieKind): DieGeometry {
  const shape = shapeOf(kind);
  const { vertices, faces } = polyhedron(shape);
  const labels = standardLabels(kind);
  const body: number[] = [];
  const numbers: number[] = [];

  /** Lays a number on a face; `up` is the direction of its top. */
  const write = (text: string, center: Vec3, normal: Vec3, up: Vec3, height: number) => {
    const z = new THREE.Vector3(...normal);
    const y = new THREE.Vector3(...up);
    y.addScaledVector(z, -y.dot(z)).normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    const at = new THREE.Vector3(...center).addScaledVector(z, 0.012);
    for (const [px, py] of numberTriangles(text)) {
      const point = at
        .clone()
        .addScaledVector(x, px * height)
        .addScaledVector(y, py * height);
      numbers.push(point.x, point.y, point.z);
    }
  };

  faces.forEach((face, faceIndex) => {
    for (let i = 1; i < face.vertices.length - 1; i++) {
      for (const index of [face.vertices[0]!, face.vertices[i]!, face.vertices[i + 1]!]) {
        body.push(...vertices[index]!);
      }
    }
    if (readsVertex(kind)) {
      // d4: three numbers per face, each near its vertex; the number read is the top one.
      for (const vertex of face.vertices) {
        const toward = vertices[vertex]!.map((v, axis) => v - face.center[axis]!);
        const at = face.center.map((c, axis) => c + toward[axis]! * 0.5);
        const [tx, ty, tz] = toward as [number, number, number];
        const [ax, ay, az] = at as [number, number, number];
        write(labels[vertex]!, [ax, ay, az], face.normal, [tx, ty, tz], face.inradius * 0.62);
      }
      return;
    }
    const size = shape === 6 ? 0.95 : shape === 10 ? 0.72 : 0.85;
    const text = labels[faceIndex]!;
    const height = face.inradius * size * (text.length > 1 ? 0.85 : 1);
    write(text, face.center, face.normal, faceUp(kind, faceIndex), height);
  });

  const bodyGeometry = geometryOf(body);
  bodyGeometry.computeVertexNormals();
  return {
    body: bodyGeometry,
    edges: new THREE.EdgesGeometry(bodyGeometry, 10),
    numbers: geometryOf(numbers),
  };
}
