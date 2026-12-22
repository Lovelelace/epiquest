import {
  type DieKind,
  type DieShape,
  faceUp,
  multiply,
  type Quat,
  readsVertex,
  rotate,
  rotationsShowing,
  shapeOf,
  standardLabels,
} from "@epiquest/rules";
import recorded from "./throws.json";

/** Position `x, y, z`, then rotation `x, y, z, w`. The die comes to rest at `x = z = 0`. */
type Frame = number[];

/** A throw recorded with the web's physics engine (see `scripts/record-dice-throws.mjs`). */
export interface RecordedThrow {
  /** Face on top at the end (vertex for a d4). */
  top: number;
  frames: Frame[];
}

const THROWS = recorded.throws as Record<`${DieShape}`, RecordedThrow[]>;
/** Played a little faster than recorded, as on the web: the roll feels snappier. */
const FRAME_SECONDS = recorded.frameSeconds / 1.35;

export function throwsOf(kind: DieKind): RecordedThrow[] {
  return THROWS[`${shapeOf(kind)}`];
}

export function throwSeconds({ frames }: RecordedThrow): number {
  return (frames.length - 1) * FRAME_SECONDS;
}

export interface Pose {
  position: [number, number, number];
  rotation: Quat;
}

/** Where the die is `seconds` after the throw starts, between two recorded frames. */
export function poseAt({ frames }: RecordedThrow, seconds: number): Pose {
  const at = Math.min(frames.length - 1, Math.max(0, seconds / FRAME_SECONDS));
  const index = Math.floor(at);
  const a = frames[index]!;
  const b = frames[Math.min(frames.length - 1, index + 1)]!;
  const mix = at - index;
  // The same rotation has two opposite quaternions: take the one on the same side.
  const side = a[3]! * b[3]! + a[4]! * b[4]! + a[5]! * b[5]! + a[6]! * b[6]! < 0 ? -1 : 1;
  const between = (i: number, sign = 1) => a[i]! + (b[i]! * sign - a[i]!) * mix;
  const q = [between(3, side), between(4, side), between(5, side), between(6, side)] as const;
  const length = Math.hypot(...q);
  return {
    position: [between(0), between(1), between(2)],
    rotation: [q[0] / length, q[1] / length, q[2] / length, q[3] / length],
  };
}

/**
 * How to turn the die before the throw so that it ends on `label`, with the number upright for
 * the player. The motion never chooses the result: the server does.
 */
export function rotationFor(kind: DieKind, thrown: RecordedThrow, label: string): Quat {
  const rotations = rotationsShowing(kind, thrown.top, label);
  if (readsVertex(kind)) return rotations[0]!;
  const end = poseAt(thrown, Infinity).rotation;
  const up = faceUp(kind, standardLabels(kind).indexOf(label));
  // `z` goes toward the player: the most negative one is the most upright.
  const tilt = (q: Quat) => rotate(multiply(end, q), up)[2];
  return rotations.reduce((best, q) => (tilt(q) < tilt(best) ? q : best));
}
