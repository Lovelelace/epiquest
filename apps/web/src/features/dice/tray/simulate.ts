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

/** Size of the tray floor, in die units (a die is about 2 wide). */
export const TRAY = { width: 16, depth: 10 } as const;
/** One frame per simulation step. */
export const STEP_SECONDS = 1 / 60;
/** Position `x, y, z` then quaternion `x, y, z, w` of each die, for each frame. */
export const FRAME_STRIDE = 7;

const MAX_STEPS = 900;
const MAX_ATTEMPTS = 8;
/** Impact strong enough to be heard. */
const AUDIBLE_SPEED = 0.8;
/** Minimum frames between two impacts of the same pair, so a bounce is not counted twice. */
const IMPACT_GAP = 5;
/** Top face flat enough to be read without doubt. */
const FLAT = 0.97;

export interface SimulationRequest {
  kinds: DieKind[];
  /** `throw`: the dice are thrown from the left. `drop`: they are placed where they are added. */
  mode: "throw" | "drop";
  /** Motion seed. The motion does not decide the result, which comes from the server. */
  seed: number;
}

/** What a die hits: the felt, the wooden rim, or another die. */
export type Surface = "felt" | "wood" | "dice";

/** A die impact, for the sound effects. */
export interface Impact {
  /** Frame where the impact happens. */
  frame: number;
  surface: Surface;
  /** Impact speed, in tray units per second. */
  speed: number;
}

export interface Simulation {
  frameCount: number;
  /** `frameCount × dice × FRAME_STRIDE` numbers. */
  frames: Float32Array;
  /** Top face (or vertex, for the d4) of each die at the end. */
  tops: number[];
  /** Impacts, in frame order. */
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
  /** Surface of each static body, by id. */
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

/** Starting positions: dice thrown from the left edge, or placed in a grid. */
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
 * Steps the simulation until the dice stop. Also records impacts: at each step, the highest
 * approach speed of each pair in contact (die and felt, die and rim, two dice). A die that tips
 * over onto another face hits the felt without leaving it: that counts too.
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
 * Computes the dice motion until they stop. Same request, same motion.
 *
 * For a throw, a die can end up tilted against another die or against the rim: its top face would
 * be ambiguous. We then try again with another throw (8 attempts at most), and keep the one that
 * leaves the fewest tilted dice.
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

/** Final orientation of a die in a simulation, as a quaternion `[x, y, z, w]`. */
export function finalQuaternion(
  simulation: Simulation,
  dieIndex: number,
  diceCount: number,
): [number, number, number, number] {
  const offset = ((simulation.frameCount - 1) * diceCount + dieIndex) * FRAME_STRIDE + 3;
  const f = simulation.frames;
  return [f[offset]!, f[offset + 1]!, f[offset + 2]!, f[offset + 3]!];
}
