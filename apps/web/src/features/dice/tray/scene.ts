import * as THREE from "three";
import {
  polyhedron,
  readsVertex,
  shapeOf,
  standardLabels,
  type DieKind,
  type Vec3,
} from "./polyhedra";
import { FRAME_STRIDE, STEP_SECONDS, TRAY, type Impact, type Simulation } from "./simulate";

/** Couleur de chaque dé : ivoire, le d20 doré, les dizaines du d100 rosées. */
const COLORS: Record<string, number> = { 20: 0xf6d48a, pct: 0xe8b49a };
const IVORY = 0xf4ead7;
const DISCARDED = 0x6f675c;
/** La lecture va un peu plus vite que la simulation : le jet paraît plus nerveux. */
const PLAYBACK_SPEED = 1.35;

interface DieMesh {
  kind: DieKind;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
}

const v3 = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);

/**
 * Dessine le plateau et rejoue les mouvements calculés par `simulate`. Ne décide de rien :
 * les nombres à afficher sur chaque face lui sont donnés.
 */
export class DiceScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  private readonly resizeObserver: ResizeObserver;
  private readonly labelGeometry = new THREE.PlaneGeometry(1, 1);
  private readonly labelMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private readonly geometries = new Map<
    number,
    { body: THREE.BufferGeometry; edges: THREE.EdgesGeometry }
  >();
  private dice: DieMesh[] = [];
  private playback: {
    simulation: Simulation;
    startedAt: number;
    /** Dernière image affichée : les chocs jusqu'à elle ont déjà été joués. */
    shown: number;
    /** Prochain choc à jouer. */
    nextImpact: number;
    done: () => void;
  } | null = null;
  private frame = 0;

  constructor(
    private readonly host: HTMLElement,
    private readonly reducedMotion: boolean,
    /** Appelé à chaque choc d'un dé pendant l'animation (pour le bruitage). */
    private readonly onImpact: (impact: Impact) => void = () => {},
  ) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.display = "block";
    host.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x1d2a22, 0.95));
    const sun = new THREE.DirectionalLight(0xfff6e8, 1.8);
    sun.position.set(-6, 16, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -11,
      right: 11,
      top: 8,
      bottom: -8,
      near: 1,
      far: 40,
    });
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.buildTray();

    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      this.tick();
    };
    loop();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.clear();
    this.labelMaterials.forEach((material) => {
      material.map?.dispose();
      material.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /**
   * Met en place les dés et rejoue leur mouvement. `labels[i]` : nombres du dé `i`, face par face
   * (sommet par sommet pour le d4), ou `null` pour la numérotation de référence.
   * La promesse se résout quand les dés sont arrêtés.
   */
  play(kinds: DieKind[], simulation: Simulation, labels: (string[] | null)[] = []): Promise<void> {
    this.clear();
    this.dice = kinds.map((kind, i) => this.createDie(kind, labels[i] ?? standardLabels(kind)));
    if (simulation.frameCount === 0) return Promise.resolve();
    this.apply(simulation, 0);
    return new Promise((done) => {
      this.playback = { simulation, startedAt: performance.now(), shown: 0, nextImpact: 0, done };
    });
  }

  /** Grise un dé écarté (avantage, désavantage). */
  setKept(index: number, kept: boolean): void {
    const die = this.dice[index];
    if (!die) return;
    die.material.color.set(kept ? (COLORS[String(die.kind)] ?? IVORY) : DISCARDED);
    die.material.transparent = !kept;
    die.material.opacity = kept ? 1 : 0.6;
  }

  private tick(): void {
    const playback = this.playback;
    if (playback) {
      const { simulation } = playback;
      const last = simulation.frameCount - 1;
      const elapsed = (performance.now() - playback.startedAt) / 1000;
      const index = this.reducedMotion
        ? last
        : Math.min(last, Math.floor((elapsed * PLAYBACK_SPEED) / STEP_SECONDS));
      this.apply(simulation, index);
      this.playImpacts(playback, index);
      if (index === last) {
        this.playback = null;
        playback.done();
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Joue les chocs des images qui viennent de s'afficher. Sans animation, aucun choc. Après un
   * à-coup (onglet en arrière-plan), les chocs trop anciens sont sautés plutôt que joués d'un coup.
   */
  private playImpacts(playback: NonNullable<DiceScene["playback"]>, index: number): void {
    const impacts = playback.simulation.impacts;
    const oldest = this.reducedMotion ? Infinity : Math.max(playback.shown + 1, index - 3);
    while (playback.nextImpact < impacts.length && impacts[playback.nextImpact]!.frame <= index) {
      const impact = impacts[playback.nextImpact]!;
      if (impact.frame >= oldest) this.onImpact(impact);
      playback.nextImpact += 1;
    }
    playback.shown = index;
  }

  private apply(simulation: Simulation, index: number): void {
    const n = this.dice.length;
    const f = simulation.frames;
    this.dice.forEach((die, i) => {
      const o = (index * n + i) * FRAME_STRIDE;
      die.mesh.position.set(f[o]!, f[o + 1]!, f[o + 2]!);
      die.mesh.quaternion.set(f[o + 3]!, f[o + 4]!, f[o + 5]!, f[o + 6]!);
    });
  }

  private resize(): void {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    const camera = this.camera;
    camera.aspect = width / height;
    // Recule la caméra juste assez pour voir tout le plateau, bords compris, quelle que soit la
    // forme du cadre. Le bas garde de la place pour le bouton de lancer posé par-dessus.
    const half = { x: TRAY.width / 2 + 0.9, z: TRAY.depth / 2 + 0.9 };
    const corners: THREE.Vector3[] = [];
    for (const x of [-half.x, half.x]) {
      for (const z of [-half.z, half.z]) {
        for (const y of [-0.4, 1.1]) corners.push(new THREE.Vector3(x, y, z));
      }
    }
    const direction = new THREE.Vector3(0, 0.86, 0.52).normalize();
    const target = new THREE.Vector3(0, 0, 0.6);
    let distance = 30;
    for (let i = 0; i < 8; i += 1) {
      camera.position.copy(target).addScaledVector(direction, distance);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      let extent = 0;
      for (const corner of corners) {
        const p = corner.clone().project(camera);
        extent = Math.max(extent, Math.abs(p.x) / 0.96, p.y / 0.92, -p.y / 0.8);
      }
      distance *= extent;
    }
    camera.position.copy(target).addScaledVector(direction, distance);
    camera.lookAt(target);
  }

  private buildTray(): void {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const g = canvas.getContext("2d");
    if (g) {
      const gradient = g.createRadialGradient(256, 230, 30, 256, 256, 360);
      gradient.addColorStop(0, "#26805e");
      gradient.addColorStop(0.6, "#17583f");
      gradient.addColorStop(1, "#0d3527");
      g.fillStyle = gradient;
      g.fillRect(0, 0, 512, 512);
    }
    const felt = new THREE.CanvasTexture(canvas);
    felt.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(TRAY.width, TRAY.depth),
      new THREE.MeshStandardMaterial({ map: felt, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.65 });
    const t = 0.8;
    const h = 1.1;
    const rims: [number, number, number, number][] = [
      [t, TRAY.depth + 2 * t, -(TRAY.width / 2 + t / 2), 0],
      [t, TRAY.depth + 2 * t, TRAY.width / 2 + t / 2, 0],
      [TRAY.width, t, 0, -(TRAY.depth / 2 + t / 2)],
      [TRAY.width, t, 0, TRAY.depth / 2 + t / 2],
    ];
    for (const [w, d, x, z] of rims) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
      rim.position.set(x, h / 2, z);
      rim.castShadow = true;
      rim.receiveShadow = true;
      this.scene.add(rim);
    }
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(TRAY.width + 2 * t + 0.4, 0.4, TRAY.depth + 2 * t + 0.4),
      new THREE.MeshStandardMaterial({ color: 0x3e2614, roughness: 0.8 }),
    );
    base.position.y = -0.21;
    base.receiveShadow = true;
    this.scene.add(base);
  }

  private geometryFor(kind: DieKind) {
    const shape = shapeOf(kind);
    let found = this.geometries.get(shape);
    if (!found) {
      const { vertices, faces } = polyhedron(shape);
      const positions: number[] = [];
      for (const face of faces) {
        for (let i = 1; i < face.vertices.length - 1; i += 1) {
          for (const index of [face.vertices[0]!, face.vertices[i]!, face.vertices[i + 1]!]) {
            positions.push(...vertices[index]!);
          }
        }
      }
      const body = new THREE.BufferGeometry();
      body.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      body.computeVertexNormals();
      found = { body, edges: new THREE.EdgesGeometry(body, 10) };
      this.geometries.set(shape, found);
    }
    return found;
  }

  private labelMaterial(text: string): THREE.MeshStandardMaterial {
    let material = this.labelMaterials.get(text);
    if (!material) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const g = canvas.getContext("2d");
      if (g) {
        g.fillStyle = "#2a1d10";
        g.font = `700 ${text.length >= 2 ? 58 : 80}px Georgia, "Times New Roman", serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, 64, 68);
        // Le 6 et le 9 sont soulignés, comme sur les vrais dés.
        if (text === "6" || text === "9") g.fillRect(46, 106, 36, 7);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      material = new THREE.MeshStandardMaterial({
        map: texture,
        transparent: true,
        roughness: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      this.labelMaterials.set(text, material);
    }
    return material;
  }

  /** Un nombre posé sur une face : `up` indique le haut du texte. */
  private label(text: string, center: Vec3, normal: Vec3, up: Vec3, size: number): THREE.Mesh {
    const mesh = new THREE.Mesh(this.labelGeometry, this.labelMaterial(text));
    mesh.scale.set(size, size, 1);
    const z = v3(normal);
    const y = v3(up);
    y.sub(z.clone().multiplyScalar(y.dot(z))).normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    mesh.position.copy(v3(center)).addScaledVector(z, 0.004);
    return mesh;
  }

  private createDie(kind: DieKind, labels: string[]): DieMesh {
    const shape = shapeOf(kind);
    const { vertices, faces } = polyhedron(shape);
    const geometry = this.geometryFor(kind);
    const material = new THREE.MeshStandardMaterial({
      color: COLORS[String(kind)] ?? IVORY,
      roughness: 0.36,
      metalness: 0.02,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geometry.body, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.add(
      new THREE.LineSegments(
        geometry.edges,
        new THREE.LineBasicMaterial({ color: 0x5a4630, transparent: true, opacity: 0.35 }),
      ),
    );
    const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    faces.forEach((face, faceIndex) => {
      if (readsVertex(kind)) {
        // d4 : trois nombres par face, chacun près de son sommet ; le nombre lu est celui du haut.
        for (const vertex of face.vertices) {
          const toward = sub(vertices[vertex]!, face.center);
          const at: Vec3 = [
            face.center[0] + toward[0] * 0.5,
            face.center[1] + toward[1] * 0.5,
            face.center[2] + toward[2] * 0.5,
          ];
          mesh.add(this.label(labels[vertex]!, at, face.normal, toward, face.inradius * 1.05));
        }
        return;
      }
      let up: Vec3;
      if (shape === 10) {
        // Le haut du nombre pointe vers le pôle du cerf-volant, le sommet le plus éloigné.
        const far = face.vertices.reduce((a, b) =>
          Math.hypot(...sub(vertices[b]!, face.center)) >
          Math.hypot(...sub(vertices[a]!, face.center))
            ? b
            : a,
        );
        up = sub(vertices[far]!, face.center);
      } else if (face.vertices.length === 4) {
        const a = vertices[face.vertices[0]!]!;
        const b = vertices[face.vertices[1]!]!;
        up = sub([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], face.center);
      } else {
        up = sub(vertices[face.vertices[0]!]!, face.center);
      }
      const size = face.inradius * (shape === 10 || shape === 6 ? 1.25 : 1.55);
      mesh.add(this.label(labels[faceIndex]!, face.center, face.normal, up, size));
    });
    this.scene.add(mesh);
    return { kind, mesh, material };
  }

  private clear(): void {
    this.playback?.done();
    this.playback = null;
    for (const die of this.dice) {
      this.scene.remove(die.mesh);
      die.material.dispose();
    }
    this.dice = [];
  }
}
