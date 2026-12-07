import { createSeededRandom } from "@epiquest/rules";
import {
  Body,
  ContactMaterial,
  ConvexPolyhedron,
  Material,
  Plane,
  Vec3 as PhysicsVec3,
  World,
} from "cannon-es";
import { polyhedron, shapeOf, upward, type DieKind, type DieShape } from "./polyhedra";

/** Taille du fond du plateau, en unités de dé (un dé fait environ 2 de large). */
export const TRAY = { width: 16, depth: 10 } as const;
/** Une image par pas de simulation. */
export const STEP_SECONDS = 1 / 60;
/** Position `x, y, z` puis quaternion `x, y, z, w` de chaque dé, pour chaque image. */
export const FRAME_STRIDE = 7;

const MAX_STEPS = 900;
const MAX_ATTEMPTS = 8;
/** Choc assez fort pour s'entendre. */
const AUDIBLE_SPEED = 0.8;
/** Images minimum entre deux chocs d'une même paire, pour ne pas compter deux fois un rebond. */
const IMPACT_GAP = 5;
/** Face du haut assez à plat pour être lue sans hésiter. */
const FLAT = 0.97;

export interface SimulationRequest {
  kinds: DieKind[];
  /** `throw` : les dés sont lancés depuis la gauche. `drop` : ils sont posés là où on les ajoute. */
  mode: "throw" | "drop";
  /** Graine du mouvement. Le mouvement ne décide pas du résultat, qui vient du serveur. */
  seed: number;
}

/** Ce que heurte un dé : le tapis, le bois du bord, ou un autre dé. */
export type Surface = "felt" | "wood" | "dice";

/** Choc d'un dé, pour le bruitage. */
export interface Impact {
  /** Image où le choc a lieu. */
  frame: number;
  surface: Surface;
  /** Vitesse du choc, en unités du plateau par seconde. */
  speed: number;
}

export interface Simulation {
  frameCount: number;
  /** `frameCount × dés × FRAME_STRIDE` nombres. */
  frames: Float32Array;
  /** Face (ou sommet, pour le d4) du haut de chaque dé à la fin. */
  tops: number[];
  /** Chocs, dans l'ordre des images. */
  impacts: Impact[];
}

const shapes = new Map<DieShape, ConvexPolyhedron>();

function shapeFor(kind: DieKind): ConvexPolyhedron {
  const shape = shapeOf(kind);
  let found = shapes.get(shape);
  if (!found) {
    const { vertices, faces } = polyhedron(shape);
    found = new ConvexPolyhedron({
      vertices: vertices.map(([x, y, z]) => new PhysicsVec3(x, y, z)),
      faces: faces.map((face) => face.vertices),
    });
    shapes.set(shape, found);
  }
  return found;
}

interface Tray {
  world: World;
  diceMaterial: Material;
  /** Surface de chaque corps fixe, par identifiant. */
  surfaces: Map<number, Surface>;
}

function createWorld(): Tray {
  const world = new World({ gravity: new PhysicsVec3(0, -32, 0) });
  world.allowSleep = true;
  const diceMaterial = new Material("dice");
  const floor = new Material("floor");
  const wall = new Material("wall");
  world.addContactMaterial(
    new ContactMaterial(diceMaterial, floor, { friction: 0.32, restitution: 0.32 }),
  );
  world.addContactMaterial(
    new ContactMaterial(diceMaterial, wall, { friction: 0.05, restitution: 0.55 }),
  );
  world.addContactMaterial(
    new ContactMaterial(diceMaterial, diceMaterial, { friction: 0.2, restitution: 0.35 }),
  );
  const surfaces = new Map<number, Surface>();
  const plane = (material: Material, x: number, z: number, rx: number, ry: number) => {
    const body = new Body({ mass: 0, material, shape: new Plane() });
    body.position.set(x, 0, z);
    body.quaternion.setFromEuler(rx, ry, 0);
    world.addBody(body);
    surfaces.set(body.id, material === floor ? "felt" : "wood");
  };
  plane(floor, 0, 0, -Math.PI / 2, 0);
  plane(wall, -TRAY.width / 2, 0, 0, Math.PI / 2);
  plane(wall, TRAY.width / 2, 0, 0, -Math.PI / 2);
  plane(wall, 0, -TRAY.depth / 2, 0, 0);
  plane(wall, 0, TRAY.depth / 2, 0, Math.PI);
  return { world, diceMaterial, surfaces };
}

type Unit = () => number;

function place(body: Body, unit: Unit, position: number[], velocity: number[], spin: number) {
  const between = (a: number, b: number) => a + unit() * (b - a);
  body.position.set(position[0]!, position[1]!, position[2]!);
  body.quaternion.setFromEuler(
    between(0, 2 * Math.PI),
    between(0, 2 * Math.PI),
    between(0, 2 * Math.PI),
  );
  body.velocity.set(velocity[0]!, velocity[1]!, velocity[2]!);
  body.angularVelocity.set(between(-spin, spin), between(-spin, spin), between(-spin, spin));
  body.wakeUp();
}

/** Positions de départ : dés lancés depuis le bord gauche, ou posés en grille. */
function start(bodies: Body[], mode: SimulationRequest["mode"], unit: Unit) {
  const between = (a: number, b: number) => a + unit() * (b - a);
  if (mode === "throw") {
    bodies.forEach((body, i) => {
      const row = i % 4;
      const column = Math.floor(i / 4) % 3;
      const layer = Math.floor(i / 12);
      place(
        body,
        unit,
        [-TRAY.width / 2 + 1.4 + column * 2.3, 2.6 + layer * 2.5, -3.3 + row * 2.2],
        [between(15, 22), between(-2, 1), between(-4, 4)],
        18,
      );
    });
    return;
  }
  const n = bodies.length;
  const columns = Math.min(n, Math.ceil(Math.sqrt(n * 1.7)));
  const rows = Math.ceil(n / columns);
  const dx = Math.min(2.6, (TRAY.width - 3) / Math.max(1, columns - 1));
  const dz = Math.min(2.6, (TRAY.depth - 3) / Math.max(1, rows - 1));
  bodies.forEach((body, i) => {
    const column = i % columns;
    const row = Math.floor(i / columns);
    place(
      body,
      unit,
      [
        (column - (columns - 1) / 2) * dx + between(-0.25, 0.25),
        1.6 + between(0, 0.5),
        (row - (rows - 1) / 2) * dz + between(-0.25, 0.25),
      ],
      [0, 0, 0],
      3,
    );
  });
}

/**
 * Fait avancer la simulation jusqu'à l'arrêt des dés. Note aussi les chocs : à chaque pas, la
 * vitesse d'approche la plus forte de chaque paire en contact (dé et tapis, dé et bord, deux dés).
 * Un dé qui bascule sur une autre face frappe le tapis sans le quitter : il compte aussi.
 */
function run(
  tray: Tray,
  bodies: Body[],
): { frames: Float32Array; frameCount: number; impacts: Impact[] } {
  const { world, surfaces } = tray;
  const n = bodies.length;
  const chunks: Float32Array[] = [];
  const impacts: Impact[] = [];
  const lastImpact = new Map<string, number>();
  let calm = 0;
  for (let step = 0; step < MAX_STEPS; step += 1) {
    world.step(STEP_SECONDS);
    const frame = new Float32Array(n * FRAME_STRIDE);
    bodies.forEach((body, i) => {
      const { position: p, quaternion: q } = body;
      frame.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], i * FRAME_STRIDE);
    });
    chunks.push(frame);

    const strongest = new Map<string, { surface: Surface; speed: number }>();
    for (const contact of world.contacts) {
      const speed = -contact.getImpactVelocityAlongNormal();
      if (speed < AUDIBLE_SPEED) continue;
      const a = contact.bi.id;
      const b = contact.bj.id;
      const surface = surfaces.get(a) ?? surfaces.get(b) ?? "dice";
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      const known = strongest.get(key);
      if (!known || speed > known.speed) strongest.set(key, { surface, speed });
    }
    strongest.forEach(({ surface, speed }, key) => {
      const previous = lastImpact.get(key);
      if (previous !== undefined && step - previous < IMPACT_GAP) return;
      lastImpact.set(key, step);
      impacts.push({ frame: chunks.length - 1, surface, speed });
    });

    const still = bodies.every(
      (body) =>
        body.sleepState === Body.SLEEPING ||
        (body.velocity.length() < 0.12 && body.angularVelocity.length() < 0.2),
    );
    calm = still ? calm + 1 : 0;
    if (step > 20 && calm >= 15) break;
  }
  const frames = new Float32Array(chunks.length * n * FRAME_STRIDE);
  chunks.forEach((chunk, i) => frames.set(chunk, i * n * FRAME_STRIDE));
  return { frames, frameCount: chunks.length, impacts };
}

/**
 * Calcule le mouvement des dés jusqu'à ce qu'ils s'arrêtent. Même requête, même mouvement.
 *
 * Pour un lancer, un dé peut finir penché contre un autre ou contre un bord : sa face du haut
 * serait douteuse. On recommence alors avec un autre lancer (8 essais au plus), et on garde
 * celui qui laisse le moins de dés penchés.
 */
export function simulate({ kinds, mode, seed }: SimulationRequest): Simulation {
  const roll = createSeededRandom(seed);
  const unit: Unit = () => (roll(1 << 30) - 1) / (1 << 30);
  const tray = createWorld();
  const { world, diceMaterial } = tray;
  const bodies = kinds.map((kind) => {
    const body = new Body({
      mass: 1,
      shape: shapeFor(kind),
      material: diceMaterial,
      allowSleep: true,
      sleepSpeedLimit: 0.45,
      sleepTimeLimit: 0.2,
      linearDamping: 0.18,
      angularDamping: 0.22,
    });
    world.addBody(body);
    return body;
  });
  let best: Simulation | null = null;
  let bestTilted = Infinity;
  const attempts = mode === "throw" ? MAX_ATTEMPTS : 1;
  for (let attempt = 0; attempt < attempts && bestTilted > 0; attempt += 1) {
    start(bodies, mode, unit);
    const { frames, frameCount, impacts } = run(tray, bodies);
    const ends = bodies.map((body, i) => {
      const { x, y, z, w } = body.quaternion;
      return upward(kinds[i]!, [x, y, z, w]);
    });
    const tilted = ends.filter((end) => end.alignment < FLAT).length;
    if (tilted < bestTilted) {
      bestTilted = tilted;
      best = { frames, frameCount, impacts, tops: ends.map((end) => end.index) };
    }
  }
  return best ?? { frames: new Float32Array(0), frameCount: 0, tops: [], impacts: [] };
}

/** Dernière orientation d'un dé dans une simulation, en quaternion `[x, y, z, w]`. */
export function finalQuaternion(
  simulation: Simulation,
  dieIndex: number,
  diceCount: number,
): [number, number, number, number] {
  const offset = ((simulation.frameCount - 1) * diceCount + dieIndex) * FRAME_STRIDE + 3;
  const f = simulation.frames;
  return [f[offset]!, f[offset + 1]!, f[offset + 2]!, f[offset + 3]!];
}
