/**
 * Formes des dés du plateau 3D, numérotation de leurs faces et symétries.
 *
 * Le résultat d'un jet vient du serveur. Le plateau calcule d'abord la trajectoire des dés, regarde
 * quelle face finit en haut, puis tourne la numérotation du dé (par une de ses symétries) pour que
 * cette face porte la valeur tirée. Le dé reste un vrai dé : chaque face a un nombre différent, et
 * les faces opposées gardent leur somme habituelle (7 pour un d6, 21 pour un d20…).
 *
 * Ce module ne dépend ni de three.js ni du moteur physique : il est utilisé par les deux, et testé seul.
 */

export type Vec3 = readonly [number, number, number];
/** Quaternion `[x, y, z, w]`, comme dans le moteur physique et three.js. */
export type Quat = readonly [number, number, number, number];

/** Dés physiques du plateau. Un d100 est lancé comme deux d10 : `"pct"` (dizaines) et `10` (unités). */
export type DieKind = 4 | 6 | 8 | 10 | 12 | 20 | "pct";
export type DieShape = 4 | 6 | 8 | 10 | 12 | 20;

export interface Face {
  /** Indices des sommets, dans le sens trigonométrique vu de l'extérieur. */
  vertices: number[];
  center: Vec3;
  /** Normale sortante, de longueur 1. */
  normal: Vec3;
  /** Distance du centre de la face à son bord le plus proche : sert à dimensionner les nombres. */
  inradius: number;
}

export interface Polyhedron {
  vertices: Vec3[];
  faces: Face[];
}

/** Rotation qui laisse le dé inchangé, et la façon dont elle échange ses faces et ses sommets. */
export interface Symmetry {
  /** `faces[i]` : face où arrive la face `i`. */
  faces: number[];
  /** `vertices[i]` : sommet où arrive le sommet `i`. */
  vertices: number[];
}

const EPSILON = 1e-6;

/** Rayon de chaque dé (distance du centre aux sommets), en unités du plateau. */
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

/** Fait tourner `v` par le quaternion `q`. */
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
      // Trapézoèdre pentagonal : deux pôles et dix sommets en zigzag. La hauteur des pôles rend
      // chaque face (un cerf-volant) parfaitement plane.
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
 * Enveloppe convexe d'un petit nuage de points : chaque plan passant par trois sommets et laissant
 * tous les autres du même côté porte une face. Assez rapide pour 20 sommets.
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

/** Ordre fixe des faces : de haut en bas, puis par angle. Le même pour tous les clients. */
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

/** Forme d'un dé, centrée sur l'origine. Calculée une fois, puis gardée. */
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

/** Le d4 se lit au sommet du haut ; les autres dés, à la face du haut. */
export function readsVertex(kind: DieKind): boolean {
  return kind === 4;
}

const symmetryCache = new Map<DieShape, Symmetry[]>();

/**
 * Toutes les rotations qui laissent le dé inchangé : on envoie la face 0 et l'un de ses sommets sur
 * chaque face et chacun de ses sommets, et on garde les rotations qui envoient tous les sommets
 * sur des sommets.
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
      // Rotation qui envoie le repère source sur le repère cible.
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

/** Nombres que porte le dé dans sa position de référence (par face, ou par sommet pour le d4). */
export function standardLabels(kind: DieKind): string[] {
  const shape = shapeOf(kind);
  const { vertices, faces } = polyhedron(shape);
  if (readsVertex(kind)) return vertices.map((_, index) => String(index + 1));
  // Valeurs du dé, de la plus petite à la plus grande : 1..n, 0..9 pour un d10, 00..90 pour les dizaines.
  const values =
    kind === "pct"
      ? Array.from({ length: 10 }, (_, i) => i * 10)
      : kind === 10
        ? Array.from({ length: 10 }, (_, i) => i)
        : Array.from({ length: shape }, (_, i) => i + 1);
  const labels: string[] = new Array<string>(faces.length);
  let low = 0;
  let high = values.length - 1;
  // Chaque paire de faces opposées reçoit la plus petite et la plus grande valeur restantes.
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

/** Texte attendu en haut du dé physique pour une valeur tirée. */
export function labelForValue(kind: DieKind, value: number): string {
  if (kind === "pct") return text(kind, Math.floor((value % 100) / 10) * 10);
  if (kind === 10) return String(value % 10);
  return String(value);
}

/**
 * Face (ou sommet, pour le d4) tournée vers le haut quand le dé a l'orientation `q`, et à quel
 * point elle est à plat (1 : parfaitement à plat).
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
 * Numérotation du dé pour que `label` soit en haut, à l'emplacement `top` (face, ou sommet du d4).
 *
 * C'est la numérotation de référence tournée par une symétrie du dé : le dé obtenu est un dé normal,
 * dont les faces portent toutes des nombres différents. `pick` choisit parmi les symétries possibles
 * (par défaut la première), pour que deux jets identiques ne montrent pas toujours les mêmes faces voisines.
 *
 * @throws Error si `label` n'existe pas sur ce dé.
 */
export function labelsShowing(
  kind: DieKind,
  top: number,
  label: string,
  pick: (count: number) => number = () => 0,
): string[] {
  const standard = standardLabels(kind);
  const source = standard.indexOf(label);
  if (source === -1) throw new Error(`Le dé ${String(kind)} n'a pas de face « ${label} ».`);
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
