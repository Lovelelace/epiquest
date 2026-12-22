/**
 * Records the dice throws replayed by the 3D tray: `pnpm --filter @epiquest/mobile dice:record`.
 *
 * The web computes the physics of each roll. A phone would take seconds for many dice: the app
 * replays real throws, computed here once with the same engine (cannon-es) and the same settings.
 *
 * Each throw is one die alone on the felt, coming from the left and ending at the origin. It is
 * kept when the die stops flat, near where it first touched the felt (it then never crosses the
 * wooden rim), with its number readable from the player's side.
 */
import { writeFileSync } from "node:fs";
import { URL } from "node:url";
import {
  createSeededRandom,
  faceUp,
  polyhedron,
  rotate,
  rotationsShowing,
  readsVertex,
  standardLabels,
  upward,
} from "@epiquest/rules";
import { Body, ContactMaterial, ConvexPolyhedron, Material, Plane, Vec3, World } from "cannon-es";

const OUTPUT = new URL("../src/features/dice/tray/throws.json", import.meta.url);
const SHAPES = [4, 6, 8, 10, 12, 20];
const VARIANTS = 5;
const STEP = 1 / 60;
/** One frame kept out of three: the tray interpolates between them. */
const KEEP = 3;
const MAX_STEPS = 130;

function throwDie(shape, seed) {
  const roll = createSeededRandom(seed);
  const between = (a, b) => a + ((roll(1 << 30) - 1) / (1 << 30)) * (b - a);
  const world = new World({ gravity: new Vec3(0, -32, 0) });
  const dice = new Material("dice");
  const felt = new Material("felt");
  world.addContactMaterial(new ContactMaterial(dice, felt, { friction: 0.32, restitution: 0.32 }));
  const floor = new Body({ mass: 0, material: felt, shape: new Plane() });
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(floor);
  const { vertices, faces } = polyhedron(shape);
  const body = new Body({
    mass: 1,
    material: dice,
    linearDamping: 0.18,
    angularDamping: 0.22,
    shape: new ConvexPolyhedron({
      vertices: vertices.map((v) => new Vec3(...v)),
      faces: faces.map((face) => face.vertices),
    }),
  });
  body.position.set(0, 11, 0);
  body.quaternion.setFromEuler(between(0, 6.28), between(0, 6.28), between(0, 6.28));
  body.velocity.set(between(5, 9), between(-6, -2), between(-1.5, 1.5));
  body.angularVelocity.set(between(-14, 14), between(-14, 14), between(-14, 14));
  world.addBody(body);

  const frames = [];
  let touch = null;
  let calm = 0;
  for (let step = 0; step < MAX_STEPS; step++) {
    const { position: p, quaternion: q } = body;
    frames.push([p.x, p.y, p.z, q.x, q.y, q.z, q.w]);
    world.step(STEP);
    if (touch === null && world.contacts.length > 0) touch = [p.x, p.z];
    calm = body.velocity.length() < 0.1 && body.angularVelocity.length() < 0.15 ? calm + 1 : 0;
    if (calm >= 6) return { frames, touch };
  }
  return null;
}

/** Is the number on top upright, seen from the player's side? At least for one way to turn it. */
function isReadable(shape, top, q) {
  if (readsVertex(shape)) return true;
  const label = standardLabels(shape)[top];
  return rotationsShowing(shape, top, label).some((rotation) => {
    const up = rotate(q, rotate(rotation, faceUp(shape, top)));
    return up[2] < -Math.cos((18 * Math.PI) / 180);
  });
}

function record(shape) {
  const kept = [];
  for (let seed = 1; kept.length < VARIANTS; seed++) {
    if (seed > 200_000) throw new Error(`Not enough good throws for a d${shape}.`);
    const thrown = throwDie(shape, seed * 7919 + shape);
    if (!thrown?.touch) continue;
    const end = thrown.frames.at(-1);
    const q = end.slice(3);
    const { index: top, alignment } = upward(shape, q);
    const rolled = end[0] - thrown.touch[0];
    if (alignment < 0.9995 || rolled < 0.7 || rolled > 1.7) continue;
    if (Math.abs(end[2] - thrown.touch[1]) > 0.7 || !isReadable(shape, top, q)) continue;
    const frames = thrown.frames.filter((_, i) => i % KEEP === 0 || i === thrown.frames.length - 1);
    kept.push({
      top,
      frames: frames.map(([x, y, z, ...rest]) =>
        [x - end[0], y, z - end[2], ...rest].map((value) => Math.round(value * 1000) / 1000),
      ),
    });
  }
  return kept;
}

const throws = Object.fromEntries(SHAPES.map((shape) => [shape, record(shape)]));
writeFileSync(OUTPUT, `${JSON.stringify({ frameSeconds: KEEP * STEP, throws })}\n`);
