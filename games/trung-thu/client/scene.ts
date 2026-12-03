/**
 * The pond in Three.js: a moonlit Mid-Autumn night built from primitives in code. Jetties stand on
 * the near shore, flower lanterns drift on the water and fish swim as shadows under it.
 * `PondView.draw` takes one frame's fish and lines and moves the meshes to match.
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Line as ThreeLine,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import {
  type Fish,
  type FishKind,
  jettyOf,
  type Kind,
  type Line,
  POND,
  REACH,
} from '../server/game/model.js';

/** One colour per seat. */
export const SEAT_COLORS = ['#e0553d', '#4a8fe0', '#e8c04a', '#58b368'] as const;

const FISH_LOOK: Record<FishKind, { length: number; color: string; opacity: number }> = {
  gold: { length: 1.4, color: '#ffc83d', opacity: 1 },
  carp: { length: 1.3, color: '#e8663a', opacity: 0.92 },
  perch: { length: 1.0, color: '#9db8a8', opacity: 0.88 },
  fry: { length: 0.62, color: '#d4e0ec', opacity: 0.85 },
};

const flat = (color: string, extra: { roughness?: number; emissive?: string; ei?: number } = {}) =>
  new MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: extra.roughness ?? 0.85,
    ...(extra.emissive && { emissive: extra.emissive, emissiveIntensity: extra.ei ?? 1 }),
  });

/** A soft round glow, drawn once, for lanterns and the moon's path. */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The night sky behind everything: deep blue, stars and a full moon high on the right. */
function skyTexture(width: number, height: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(width / 2));
  c.height = Math.max(2, Math.round(height / 2));
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#060b1c');
  grad.addColorStop(0.6, '#13224a');
  grad.addColorStop(1, '#1d2f55');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 120; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.6})`;
    g.fillRect(rand() * c.width, rand() * c.height * 0.5, 1, 1);
  }
  const mx = c.width * 0.8;
  const my = c.height * 0.14;
  const r = Math.max(14, Math.min(c.width, c.height) * 0.07);
  const halo = g.createRadialGradient(mx, my, r * 0.8, mx, my, r * 4);
  halo.addColorStop(0, 'rgba(255,236,190,0.35)');
  halo.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, c.width, c.height);
  const disc = g.createRadialGradient(mx - r * 0.3, my - r * 0.3, r * 0.1, mx, my, r);
  disc.addColorStop(0, '#fffbe8');
  disc.addColorStop(1, '#f3dc9a');
  g.fillStyle = disc;
  g.beginPath();
  g.arc(mx, my, r, 0, Math.PI * 2);
  g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A fish's shadow: a body and a tail, flat on the water, pointing along +x. */
function fishMesh(kind: FishKind) {
  const look = FISH_LOOK[kind];
  const mat = new MeshBasicMaterial({
    color: look.color,
    transparent: true,
    opacity: look.opacity,
    depthWrite: false,
  });
  const group = new Group();
  const body = new Mesh(new CircleGeometry(0.5, 20), mat);
  body.rotation.x = -Math.PI / 2;
  body.scale.set(look.length, 0.36 * look.length, 1);
  const tail = new Mesh(new ConeGeometry(0.16 * look.length, 0.34 * look.length, 3), mat);
  tail.rotation.set(0, 0, Math.PI / 2);
  tail.scale.set(1, 1, 0.15);
  tail.position.set(-0.6 * look.length, 0, 0);
  const swim = new Group();
  swim.add(body, tail);
  group.add(swim);
  group.position.y = 0.02;
  return { group, tail, kind };
}

interface FishView {
  group: Group;
  tail: Mesh;
  kind: FishKind;
  seen: number;
}

interface Angler {
  group: Group;
  rod: Group;
  tip: Vector3;
  float: Group;
  line: ThreeLine;
  linePos: Float32BufferAttribute;
  reach: Mesh;
  /** What is coming in on the hook, while reeling. */
  carried: Group | null;
  carriedKind: Kind | null;
}

interface Ripple {
  mesh: Mesh;
  born: number;
  life: number;
  size: number;
}

interface Lantern {
  group: Group;
  x: number;
  z: number;
  phase: number;
  speed: number;
}

/** What `draw` needs for one frame. */
export interface DrawInput {
  fish: Fish[];
  lines: Line[];
  /** The viewer's seat, or -1. */
  me: number;
  /** Whether the viewer may cast now (shows how far they reach). */
  canCast: boolean;
  now: number;
  dt: number;
}

export class PondView {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, 1, 0.1, 200);
  private readonly ray = new Raycaster();
  private readonly glow = glowTexture();
  private readonly water: Mesh;
  private readonly fishViews = new Map<number, FishView>();
  private readonly anglers: Angler[] = [];
  private readonly ripples: Ripple[] = [];
  private readonly lanterns: Lantern[] = [];
  private readonly marker: Mesh;
  private width = 1;
  private height = 1;
  private count = 0;
  /** `?splash`: a little wider framing. */
  splash = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.scene.background = new Color('#0b1430');

    this.scene.add(new HemisphereLight('#8ea3d8', '#1a2a1c', 1.3));
    this.scene.add(new AmbientLight('#4a5a8a', 0.5));
    const moon = new DirectionalLight('#dfe6ff', 1.3);
    moon.position.set(6, 12, -8);
    this.scene.add(moon);

    const ground = new Shape();
    const back = POND.rz + 4.6;
    ground.moveTo(-40, -40);
    ground.lineTo(40, -40);
    ground.lineTo(40, back);
    ground.lineTo(-40, back);
    const hole = new Path();
    hole.absellipse(0, 0, POND.rx + 0.05, POND.rz + 0.05, 0, Math.PI * 2, false, 0);
    ground.holes.push(hole);
    const grass = new Mesh(new ShapeGeometry(ground, 64), flat('#24452f'));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = 0.06;
    this.scene.add(grass);

    this.water = new Mesh(
      new CircleGeometry(1, 64),
      new MeshStandardMaterial({ color: '#1f5482', roughness: 0.3, metalness: 0.2 }),
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.scale.set(POND.rx, POND.rz, 1);
    this.scene.add(this.water);

    const moonPath = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({
        map: this.glow,
        color: '#ffe9b0',
        transparent: true,
        opacity: 0.35,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    moonPath.rotation.x = -Math.PI / 2;
    moonPath.scale.set(2.6, POND.rz * 1.6, 1);
    moonPath.position.set(POND.rx * 0.35, 0.01, -0.6);
    this.scene.add(moonPath);

    const bank = new Mesh(new TorusGeometry(1, 0.035, 6, 96), flat('#5a4a36'));
    bank.rotation.x = Math.PI / 2;
    bank.scale.set(POND.rx + 0.05, POND.rz + 0.05, 1);
    bank.position.y = 0.04;
    this.scene.add(bank);

    this.addShore();
    this.addLilies();
    this.addLanterns();

    this.marker = new Mesh(
      new RingGeometry(0.22, 0.3, 32),
      new MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.position.y = 0.03;
    this.marker.visible = false;
    this.scene.add(this.marker);
  }

  /** Stones round the bank, trees and a string of red lanterns along the far shore. */
  private addShore() {
    const stone = flat('#4d5563');
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + Math.sin(i * 3.1) * 0.04;
      const s = 0.18 + ((i * 37) % 10) / 40;
      const rock = new Mesh(new SphereGeometry(s, 5, 4), stone);
      rock.position.set(Math.cos(a) * (POND.rx + 0.3), 0.05, Math.sin(a) * (POND.rz + 0.3));
      rock.scale.y = 0.6;
      this.scene.add(rock);
    }
    const leaf = flat('#1f4430');
    const trunk = flat('#3a2a1e');
    for (let i = 0; i < 14; i++) {
      const x = -POND.rx - 3 + i * ((POND.rx * 2 + 6) / 13);
      const z = -POND.rz - 3.4 - ((i * 53) % 7) / 4;
      const h = 1.5 + ((i * 29) % 9) / 9;
      const tree = new Group();
      const t = new Mesh(new CylinderGeometry(0.12, 0.16, 0.8, 6), trunk);
      t.position.y = 0.4;
      const c = new Mesh(new ConeGeometry(0.75, h, 7), leaf);
      c.position.y = 0.8 + h / 2;
      tree.add(t, c);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    }
    // Red lanterns strung between two poles over the far bank.
    const pole = flat('#3a2a1e');
    const span = POND.rx * 1.3;
    for (const x of [-span, span]) {
      const p = new Mesh(new CylinderGeometry(0.06, 0.06, 2.6, 6), pole);
      p.position.set(x, 1.3, -POND.rz - 1);
      this.scene.add(p);
    }
    const red = flat('#d33a2c', { emissive: '#ff5a2a', ei: 1.4 });
    const glowMat = new MeshBasicMaterial({
      map: this.glow,
      color: '#ff8a4a',
      transparent: true,
      opacity: 0.5,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 9; i++) {
      const k = (i + 0.5) / 9;
      const x = -span + k * span * 2;
      const y = 2.4 - Math.sin(k * Math.PI) * 0.7;
      const l = new Mesh(new SphereGeometry(0.2, 10, 8), red);
      l.scale.y = 1.25;
      l.position.set(x, y, -POND.rz - 1);
      const g = new Mesh(new PlaneGeometry(1.4, 1.4), glowMat);
      g.position.copy(l.position);
      g.lookAt(0, 20, 30);
      this.scene.add(l, g);
    }
    const light = new PointLight('#ff8a4a', 6, 14, 1.6);
    light.position.set(0, 2, -POND.rz - 0.6);
    this.scene.add(light);
  }

  private addLilies() {
    const pad = flat('#2f6b3a');
    const spots = [
      [-6.2, -2.1],
      [-5.6, -2.9],
      [6.4, 1.6],
      [5.6, 2.6],
      [-2.4, -4.2],
      [3.1, -4.0],
    ];
    for (const [x, z] of spots) {
      const m = new Mesh(new CircleGeometry(0.42, 14, 0.4, Math.PI * 2 - 0.5), pad);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = (x as number) * 1.7;
      m.position.set(x as number, 0.025, z as number);
      this.scene.add(m);
    }
  }

  /** Flower lanterns (hoa đăng) drifting on the water, each with its glow. */
  private addLanterns() {
    const paper = flat('#f4b860', { emissive: '#ffae3d', ei: 1.2 });
    const petal = flat('#e2566a', { emissive: '#ff6a7a', ei: 0.4 });
    const glowMat = new MeshBasicMaterial({
      map: this.glow,
      color: '#ffb35a',
      transparent: true,
      opacity: 0.55,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const group = new Group();
      const base = new Mesh(new CylinderGeometry(0.26, 0.2, 0.08, 8), petal);
      const lamp = new Mesh(new CylinderGeometry(0.1, 0.12, 0.22, 8), paper);
      lamp.position.y = 0.14;
      const g = new Mesh(new PlaneGeometry(1.6, 1.6), glowMat);
      g.rotation.x = -Math.PI / 2;
      g.position.y = 0.02;
      group.add(base, lamp, g);
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const x = Math.cos(a) * POND.rx * 0.6;
      const z = Math.sin(a) * POND.rz * 0.55;
      group.position.set(x, 0.03, z);
      this.scene.add(group);
      this.lanterns.push({ group, x, z, phase: i * 1.3, speed: 0.05 + (i % 3) * 0.02 });
    }
  }

  /** Sets the seats: one jetty, angler, rod and float each. */
  setSeats(count: number) {
    if (count === this.count) return;
    for (const a of this.anglers) {
      this.scene.remove(a.group, a.float, a.line, a.reach);
      if (a.carried) this.scene.remove(a.carried);
    }
    this.anglers.length = 0;
    this.count = count;
    const wood = flat('#7a5a3a');
    const dark = flat('#4a3524');
    for (let seat = 0; seat < count; seat++) {
      const end = jettyOf(seat, count);
      const color = SEAT_COLORS[seat % SEAT_COLORS.length] as string;
      const group = new Group();
      const deck = new Mesh(new BoxGeometry(1.1, 0.12, 2.6), wood);
      deck.position.set(0, 0.12, 1.1);
      group.add(deck);
      for (const [px, pz] of [
        [-0.45, 0.2],
        [0.45, 0.2],
      ]) {
        const post = new Mesh(new CylinderGeometry(0.06, 0.06, 0.5, 6), dark);
        post.position.set(px as number, 0, pz as number);
        group.add(post);
      }
      const body = new Mesh(new CylinderGeometry(0.2, 0.28, 0.6, 8), flat(color));
      body.position.set(0, 0.5, 0.75);
      const head = new Mesh(new SphereGeometry(0.17, 10, 8), flat('#f0d2b0'));
      head.position.set(0, 0.95, 0.75);
      const hat = new Mesh(new ConeGeometry(0.32, 0.18, 12), flat('#d8c27a'));
      hat.position.set(0, 1.12, 0.75);
      const lamp = new Mesh(
        new SphereGeometry(0.13, 10, 8),
        flat(color, { emissive: color, ei: 1.6 }),
      );
      lamp.position.set(0.45, 0.62, 0.2);
      const lampGlow = new Mesh(
        new PlaneGeometry(1.1, 1.1),
        new MeshBasicMaterial({
          map: this.glow,
          color,
          transparent: true,
          opacity: 0.6,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      lampGlow.position.copy(lamp.position);
      lampGlow.lookAt(0, 20, 30);
      const rod = new Group();
      const pole = new Mesh(new CylinderGeometry(0.015, 0.03, 2.2, 5), dark);
      pole.position.y = 1.1;
      rod.add(pole);
      rod.position.set(0.18, 0.55, 0.65);
      rod.rotation.x = -0.7;
      group.add(body, head, hat, lamp, lampGlow, rod);
      group.position.set(end.x, 0, end.z);
      this.scene.add(group);

      const float = new Group();
      const top = new Mesh(
        new SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        flat(color, { emissive: color, ei: 0.6 }),
      );
      const bottom = new Mesh(
        new SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        flat('#f4f0e6'),
      );
      const stick = new Mesh(new CylinderGeometry(0.012, 0.012, 0.18, 4), flat('#f4f0e6'));
      stick.position.y = 0.12;
      float.add(top, bottom, stick);
      float.visible = false;
      this.scene.add(float);

      const geo = new BufferGeometry();
      const linePos = new Float32BufferAttribute(new Float32Array(3 * 12), 3);
      geo.setAttribute('position', linePos);
      const line = new ThreeLine(
        geo,
        new LineBasicMaterial({ color: '#dfe6f0', transparent: true, opacity: 0.7 }),
      );
      line.frustumCulled = false;
      line.visible = false;
      this.scene.add(line);

      const reach = new Mesh(
        new RingGeometry(REACH - 0.06, REACH, 96, 1, Math.PI, Math.PI),
        new MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
          side: DoubleSide,
        }),
      );
      reach.rotation.x = -Math.PI / 2;
      reach.position.set(end.x, 0.02, end.z);
      reach.visible = false;
      this.scene.add(reach);

      this.anglers.push({
        group,
        rod,
        tip: new Vector3(),
        float,
        line,
        linePos,
        reach,
        carried: null,
        carriedKind: null,
      });
    }
    this.fit();
  }

  /** A ring spreading on the water. */
  ripple(x: number, z: number, size = 1, now = performance.now(), life = 900) {
    const mesh = new Mesh(
      new RingGeometry(0.9, 1, 32),
      new MeshBasicMaterial({
        color: '#cfe0ff',
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.025, z);
    mesh.scale.setScalar(0.1);
    this.scene.add(mesh);
    this.ripples.push({ mesh, born: now, life, size });
  }

  /** Where a screen point (CSS px) meets the water, or null off the pond. */
  waterAt(x: number, y: number) {
    const ndc = new Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const { origin, direction } = this.ray.ray;
    if (Math.abs(direction.y) < 1e-6) return null;
    const t = -origin.y / direction.y;
    if (t < 0) return null;
    return { x: origin.x + direction.x * t, z: origin.z + direction.z * t };
  }

  /** A world point on screen, in CSS px. */
  screen(x: number, y: number, z: number) {
    const p = new Vector3(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
  }

  /** Where seat `seat`'s angler's head is on screen. */
  anglerScreen(seat: number) {
    const g = this.anglers[seat]?.group.position;
    return g ? this.screen(g.x, 1.5, g.z + 0.75) : null;
  }

  /** Shows (or hides, with null) where a tap would cast. */
  aim(at: { x: number; z: number } | null) {
    this.marker.visible = !!at;
    if (at) this.marker.position.set(at.x, 0.03, at.z);
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.scene.background = skyTexture(this.width, this.height);
    this.fit();
  }

  /** Frames the pond and the jetties as large as the screen allows. */
  private fit() {
    const pitch = MathUtils.degToRad(this.splash ? 34 : 46);
    const look = new Vector3(0, 0, 0.9);
    const dir = new Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const pts: Vector3[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pts.push(new Vector3(Math.cos(a) * (POND.rx + 0.4), 0, Math.sin(a) * (POND.rz + 0.4)));
    }
    for (let s = 0; s < Math.max(1, this.count); s++) {
      const j = jettyOf(s, Math.max(1, this.count));
      pts.push(new Vector3(j.x, 1.2, j.z + 1.6));
    }
    const mx = this.splash ? 0.78 : 0.96;
    const my = this.splash ? 0.7 : 0.84;
    let distance = 20;
    for (let i = 0; i < 6; i++) {
      this.camera.position.copy(look).addScaledVector(dir, distance);
      this.camera.lookAt(look);
      this.camera.updateMatrixWorld();
      this.camera.updateProjectionMatrix();
      let worst = 0;
      for (const p of pts) {
        const q = p.clone().project(this.camera);
        worst = Math.max(worst, Math.abs(q.x) / mx, Math.abs(q.y) / my);
      }
      distance *= worst;
    }
    this.camera.position.copy(look).addScaledVector(dir, distance);
    // Leave room at the top for the clock and the scores.
    this.camera.position.y += distance * 0.02;
    this.camera.lookAt(look.x, look.y, look.z - 0.3);
    this.camera.updateMatrixWorld();
  }

  /** Draws one frame. */
  draw({ fish, lines, me, canCast, now, dt }: DrawInput) {
    const t = now / 1000;
    const alive = new Set<number>();
    for (const f of fish) {
      alive.add(f.id);
      let view = this.fishViews.get(f.id);
      if (!view) {
        const m = fishMesh(f.kind);
        view = { ...m, seen: now };
        this.scene.add(view.group);
        this.fishViews.set(f.id, view);
      }
      view.group.position.x = f.x;
      view.group.position.z = f.z;
      view.group.rotation.y = -f.dir;
      const wag = f.mode === 'flee' ? 18 : f.mode === 'nibble' ? 10 : 6;
      view.tail.rotation.y = Math.sin(t * wag + f.id) * 0.5;
      const fade = Math.min(1, (now - view.seen) / 600);
      view.group.scale.setScalar(0.5 + fade * 0.5);
    }
    for (const [id, view] of this.fishViews) {
      if (alive.has(id)) continue;
      this.scene.remove(view.group);
      this.fishViews.delete(id);
    }

    for (const [seat, a] of this.anglers.entries()) {
      const line = lines[seat];
      a.reach.visible = seat === me && canCast;
      a.tip.set(0.18, 0.55, 0.65);
      const lean =
        !line || line.phase === 'idle'
          ? -0.7
          : line.phase === 'reel'
            ? -0.2
            : line.phase === 'bite'
              ? -0.95
              : -1.05;
      a.rod.rotation.x += (lean - a.rod.rotation.x) * Math.min(1, dt * 10);
      a.tip.set(0, 2.2, 0).applyEuler(a.rod.rotation).add(a.rod.position).add(a.group.position);
      if (!line || line.phase === 'idle') {
        a.float.visible = false;
        a.line.visible = false;
        if (a.carried) {
          this.scene.remove(a.carried);
          a.carried = null;
        }
        continue;
      }
      let fx = line.x;
      let fz = line.z;
      let fy = 0.02;
      if (line.phase === 'fly') {
        const k = 1 - line.t / 12;
        fx = MathUtils.lerp(a.tip.x, line.x, k);
        fz = MathUtils.lerp(a.tip.z, line.z, k);
        fy = MathUtils.lerp(a.tip.y, 0, k) + Math.sin(k * Math.PI) * 1.4;
      } else if (line.phase === 'reel') {
        const k = 1 - line.t / 16;
        fx = MathUtils.lerp(line.x, a.tip.x, k);
        fz = MathUtils.lerp(line.z, a.tip.z, k);
        fy = MathUtils.lerp(0.05, a.tip.y, k * k) + Math.sin(k * Math.PI) * 0.4;
        if (line.catch && !a.carried) {
          a.carried = line.catch === 'sandal' ? this.sandalMesh() : fishMesh(line.catch).group;
          a.carriedKind = line.catch;
          a.carried.rotation.set(0, 0, Math.PI / 2);
          this.scene.add(a.carried);
        }
      } else if (line.phase === 'bite') {
        fy = -0.06 + Math.sin(t * 22) * 0.04;
      } else {
        fy = 0.02 + Math.sin(t * 2 + seat) * 0.015;
        const nib = fish.find((f) => f.id === line.fish && f.mode === 'nibble');
        if (nib) fy -= Math.max(0, Math.sin(t * 9 + seat)) * 0.04;
      }
      a.float.visible = true;
      a.float.position.set(fx, fy, fz);
      if (a.carried) {
        if (line.phase !== 'reel') {
          this.scene.remove(a.carried);
          a.carried = null;
        } else {
          a.carried.position.set(fx, fy - 0.3, fz);
          a.carried.rotation.y += dt * 6;
        }
      }
      a.line.visible = true;
      const arr = a.linePos.array as Float32Array;
      const n = arr.length / 3;
      const slack = line.phase === 'wait' ? 0.35 : 0.05;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        arr[i * 3] = MathUtils.lerp(a.tip.x, fx, k);
        arr[i * 3 + 1] = MathUtils.lerp(a.tip.y, fy + 0.15, k) - Math.sin(k * Math.PI) * slack;
        arr[i * 3 + 2] = MathUtils.lerp(a.tip.z, fz, k);
      }
      a.linePos.needsUpdate = true;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i] as Ripple;
      const k = (now - r.born) / r.life;
      if (k >= 1) {
        this.scene.remove(r.mesh);
        this.ripples.splice(i, 1);
        continue;
      }
      r.mesh.scale.setScalar(0.1 + k * r.size);
      (r.mesh.material as MeshBasicMaterial).opacity = 0.6 * (1 - k);
    }

    for (const l of this.lanterns) {
      const a = t * l.speed + l.phase;
      let x = l.x + Math.sin(a) * 1.2;
      let z = l.z + Math.cos(a * 0.8) * 0.7;
      if (!this.splash) {
        x = Math.max(-POND.rx + 0.8, Math.min(POND.rx - 0.8, x));
        z = Math.max(-POND.rz + 0.8, Math.min(POND.rz - 0.8, z));
      }
      l.group.position.set(x, 0.03 + Math.sin(t * 1.5 + l.phase) * 0.015, z);
    }
    this.water.rotation.z = Math.sin(t * 0.1) * 0.002;
    this.renderer.render(this.scene, this.camera);
  }

  private sandalMesh() {
    const g = new Group();
    const sole = new Mesh(new CylinderGeometry(0.16, 0.14, 0.04, 10), flat('#6b4a2a'));
    sole.scale.set(1, 1, 2.2);
    const strap = new Mesh(new TorusGeometry(0.12, 0.02, 4, 10, Math.PI), flat('#2a6b8a'));
    strap.position.y = 0.02;
    g.add(sole, strap);
    return g;
  }
}
