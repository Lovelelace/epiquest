import { type DieKind, type PhysicalResult, type Quat, standardLabels } from "@epiquest/rules";
import type { ExpoWebGLRenderingContext } from "expo-gl";
import * as THREE from "three";
import { colors, trayColors } from "../../../shared/theme";
import { type DieGeometry, dieGeometry } from "./die-geometry";
import { type TrayLayout, trayLayout } from "./layout";
import { poseAt, type RecordedThrow, rotationFor, throwSeconds, throwsOf } from "./throws";

/** Colors of the web's 3D dice: ivory, the d20 gold, the d100's tens die pink. */
const IVORY = 0xf4ead7;
const DIE_COLORS: Partial<Record<DieKind, number>> = { 20: 0xf6d48a, pct: 0xe8b49a };
const DROPPED = 0x6f675c;
const dieColor = (kind: DieKind) => DIE_COLORS[kind] ?? IVORY;

const PICK_UP_SECONDS = 0.18;
/** Height a die reaches when picked up: out of the picture. */
const PICK_UP_HEIGHT = 16;
/** Time between two dice of a throw, and at most between the first and the last. */
const STAGGER_SECONDS = 0.05;
const MAX_STAGGER_SECONDS = 0.5;

interface Die {
  kind: DieKind;
  group: THREE.Group;
  shadow: THREE.Mesh;
  body: THREE.MeshLambertMaterial;
  thrown: RecordedThrow;
  /** Turns the die so that the throw ends on its number. */
  turned: Quat;
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/**
 * Draws the tray with three.js in the app's native OpenGL view, and replays recorded throws. It
 * decides nothing: the numbers to show are given to it. It only draws while something moves.
 */
export class TrayScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly geometries = new Map<DieKind, DieGeometry>();
  private readonly numberMaterial = new THREE.MeshBasicMaterial({ color: colors.ink });
  private readonly edgeMaterial = new THREE.LineBasicMaterial({
    color: 0x5a4630,
    transparent: true,
    opacity: 0.35,
  });
  private readonly shadowMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  private readonly shadowGeometry = softDisc();
  private readonly tray = new THREE.Group();
  private layout: TrayLayout = trayLayout(1);
  private dice: Die[] = [];
  private frame = 0;
  private stop: (() => void) | null = null;
  private pickingUp: Promise<void> = Promise.resolve();

  constructor(private readonly gl: ExpoWebGLRenderingContext) {
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    // three.js expects a canvas: it only reads its size, the drawing goes to `context`.
    const canvas = {
      width,
      height,
      style: {},
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as HTMLCanvasElement;
    this.renderer = createRenderer(canvas, gl);
    this.renderer.setSize(width, height, false);
    this.renderer.setClearColor(colors["tavern-950"]);
    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 200);
    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x1d2a22, 1.7));
    const sun = new THREE.DirectionalLight(0xfff6e8, 2.1);
    sun.position.set(-6, 16, 7);
    this.scene.add(sun, this.tray);
    this.buildTray();
  }

  /** Puts dice at rest on the tray. */
  setDice(kinds: readonly DieKind[]): void {
    this.interrupt();
    for (const { group, shadow, body } of this.dice) {
      this.scene.remove(group, shadow);
      body.dispose();
    }
    const layout = trayLayout(kinds.length);
    const isResized = layout.width !== this.layout.width || layout.depth !== this.layout.depth;
    this.layout = layout;
    if (isResized) this.buildTray();
    this.dice = kinds.map((kind) => this.createDie(kind));
    this.rest();
  }

  /** Takes the dice off the tray, while the server draws the values. */
  pickUp(): void {
    this.dice.forEach(({ kind, body }) => body.color.set(dieColor(kind)));
    this.pickingUp = this.play(PICK_UP_SECONDS, (seconds) => {
      const height = PICK_UP_HEIGHT * (seconds / PICK_UP_SECONDS) ** 2;
      this.dice.forEach((die, index) => this.place(die, index, Infinity, height));
    });
  }

  /** Throws the dice onto their results. Resolves when they have stopped. */
  async throwDice(results: readonly PhysicalResult[]): Promise<void> {
    // A quick server answers before the dice are up: they finish going up first.
    await this.pickingUp;
    this.aim(results);
    const gap = Math.min(STAGGER_SECONDS, MAX_STAGGER_SECONDS / Math.max(1, this.dice.length));
    const duration = Math.max(
      0,
      ...this.dice.map((die, index) => index * gap + throwSeconds(die.thrown)),
    );
    await this.play(duration, (seconds) => {
      this.dice.forEach((die, index) => this.place(die, index, seconds - index * gap));
    });
    this.grayOut(results);
  }

  /** Shows the results at once, without animation. */
  showResults(results: readonly PhysicalResult[]): void {
    this.interrupt();
    this.aim(results);
    this.rest();
    this.grayOut(results);
  }

  dispose(): void {
    this.interrupt();
    this.renderer.dispose();
  }

  private aim(results: readonly PhysicalResult[]): void {
    this.dice.forEach((die, index) => {
      const label = results[index]?.label;
      if (label === undefined) return;
      die.thrown = pick(throwsOf(die.kind));
      die.turned = rotationFor(die.kind, die.thrown, label);
    });
  }

  private grayOut(results: readonly PhysicalResult[]): void {
    this.dice.forEach((die, index) => {
      if (results[index]?.kept === false) die.body.color.set(DROPPED);
    });
    this.draw();
  }

  private rest(): void {
    this.dice.forEach((die, index) => this.place(die, index, Infinity));
    this.draw();
  }

  /** Moves a die to where its throw is `seconds` after it left the hand, `lift` higher. */
  private place(die: Die, index: number, seconds: number, lift = 0): void {
    const at = this.layout.places[index]!;
    const { position, rotation } = poseAt(die.thrown, seconds);
    die.group.visible = seconds >= 0;
    die.group.position.set(at.x + position[0], position[1] + lift, at.z + position[2]);
    die.group.quaternion.set(...rotation).multiply(new THREE.Quaternion(...die.turned));
    // The shadow spreads and fades as the die goes up.
    const height = Math.max(0, die.group.position.y - 1);
    die.shadow.visible = die.group.visible && height < 6;
    die.shadow.position.set(die.group.position.x + height * 0.35, 0.02, die.group.position.z);
    die.shadow.scale.setScalar(1.5 + height * 0.12);
  }

  /** Calls `update` with the elapsed time at each picture, until `duration`. */
  private play(duration: number, update: (seconds: number) => void): Promise<void> {
    this.interrupt();
    return new Promise((resolve) => {
      this.stop = resolve;
      let start: number | null = null;
      const next = (now: number) => {
        start ??= now;
        const seconds = Math.min(duration, (now - start) / 1000);
        update(seconds);
        this.draw();
        if (seconds < duration) this.frame = requestAnimationFrame(next);
        else {
          this.stop = null;
          resolve();
        }
      };
      this.frame = requestAnimationFrame(next);
    });
  }

  private interrupt(): void {
    cancelAnimationFrame(this.frame);
    this.stop?.();
    this.stop = null;
  }

  private draw(): void {
    this.renderer.render(this.scene, this.camera);
    this.gl.endFrameEXP();
  }

  private createDie(kind: DieKind): Die {
    let geometry = this.geometries.get(kind);
    if (!geometry) this.geometries.set(kind, (geometry = dieGeometry(kind)));
    const body = new THREE.MeshLambertMaterial({ color: dieColor(kind) });
    const group = new THREE.Group();
    group.add(
      new THREE.Mesh(geometry.body, body),
      new THREE.LineSegments(geometry.edges, this.edgeMaterial),
      new THREE.Mesh(geometry.numbers, this.numberMaterial),
    );
    const shadow = new THREE.Mesh(this.shadowGeometry, this.shadowMaterial);
    this.scene.add(group, shadow);
    const thrown = pick(throwsOf(kind));
    const highest = standardLabels(kind).reduce((a, b) => (Number(b) > Number(a) ? b : a));
    return { kind, group, shadow, body, thrown, turned: rotationFor(kind, thrown, highest) };
  }

  private buildTray(): void {
    for (const part of this.tray.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
      part.geometry.dispose();
      part.material.dispose();
    }
    this.tray.clear();
    const { width, depth } = this.layout;
    const felt = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshLambertMaterial({ color: trayColors.felt }),
    );
    felt.rotation.x = -Math.PI / 2;
    this.tray.add(felt);
    const [thick, high] = [0.6, 0.9];
    const rims: [number, number, number, number][] = [
      [thick, depth + 2 * thick, -(width + thick) / 2, 0],
      [thick, depth + 2 * thick, (width + thick) / 2, 0],
      [width, thick, 0, -(depth + thick) / 2],
      [width, thick, 0, (depth + thick) / 2],
    ];
    for (const [w, d, x, z] of rims) {
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(w, high, d),
        new THREE.MeshLambertMaterial({ color: trayColors.wood }),
      );
      rim.position.set(x, high / 2, z);
      this.tray.add(rim);
    }
    this.frameTray(width / 2 + thick, depth / 2 + thick, high);
  }

  /** Moves the camera just far enough to see the whole tray. */
  private frameTray(halfWidth: number, halfDepth: number, high: number): void {
    const corners = [-1, 1].flatMap((x) =>
      [-1, 1].flatMap((z) =>
        [0, high].map((y) => new THREE.Vector3(x * halfWidth, y, z * halfDepth)),
      ),
    );
    const direction = new THREE.Vector3(0, 0.91, 0.42).normalize();
    const target = new THREE.Vector3(0, 0, 0.2);
    let distance = 30;
    for (let i = 0; i < 8; i++) {
      this.camera.position.copy(target).addScaledVector(direction, distance);
      this.camera.lookAt(target);
      this.camera.updateMatrixWorld();
      const extent = corners.reduce((most, corner) => {
        const { x, y } = corner.clone().project(this.camera);
        return Math.max(most, Math.abs(x), Math.abs(y));
      }, 0);
      distance *= extent / 0.98;
    }
    this.camera.position.copy(target).addScaledVector(direction, distance);
    this.camera.lookAt(target);
  }
}

/**
 * three.js refuses WebGL 1 contexts. Before 58.0.4, `expo-gl` presents its WebGL 2 contexts as WebGL 1
 * ones too, and that version is part of Expo Go: the class three.js checks is hidden from it while
 * it starts. `supportsWebGL2` tells the truth.
 */
function createRenderer(
  canvas: HTMLCanvasElement,
  gl: ExpoWebGLRenderingContext,
): THREE.WebGLRenderer {
  const scope = globalThis as { WebGLRenderingContext?: unknown };
  const { WebGLRenderingContext } = scope;
  if ("supportsWebGL2" in gl && !gl.supportsWebGL2) throw new Error("OpenGL ES 3 is required.");
  try {
    scope.WebGLRenderingContext = undefined;
    return new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  } finally {
    scope.WebGLRenderingContext = WebGLRenderingContext;
  }
}

/** Dark disc, fading to nothing at its edge: a die's shadow on the felt. */
function softDisc(): THREE.BufferGeometry {
  const disc = new THREE.CircleGeometry(1, 24);
  disc.rotateX(-Math.PI / 2);
  const count = disc.getAttribute("position").count;
  const shades = new Float32Array(count * 4);
  shades[3] = 0.55; // the center; the rim keeps an opacity of 0
  disc.setAttribute("color", new THREE.BufferAttribute(shades, 4));
  return disc;
}
