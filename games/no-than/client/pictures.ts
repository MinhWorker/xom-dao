/** Portraits of what the scene is made of, taken from the very models. */
import {
  type BufferGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Scene,
  Sphere,
  WebGLRenderer,
} from 'three';
import {
  ARM_IDS,
  type ArmId,
  BUILD_IDS,
  type BuildId,
  FOES,
  foeOf,
} from '../server/game/content.js';
import { sculpt } from './beasts.js';
import { jointed } from './crowd.js';
import type { Model } from './model.js';
import { Model as Clay } from './model.js';
import { archerShape, MAIN, shapeOf, WORKS } from './works.js';

/** Terrain has no model in the scene: a lump of it stands for it here. */
const LUMPS: Partial<Record<BuildId, (m: Model) => void>> = {
  luy(m) {
    m.ball(['#8f4e26', '#d98d4b'], [0, 0.12, 0], [0.62, 0.42, 1.0], { flat: true });
    for (const z of [-0.6, -0.2, 0.2, 0.6]) m.box('#7a4020', [0.02, 0.5, z], [0.16, 0.13, 0.2]);
    m.box('#8fa83d', [0, -0.1, 0], [1.7, 0.16, 2.1]);
  },
  hao(m) {
    m.box('#8fa83d', [0, -0.1, 0], [1.7, 0.2, 2.1]);
    m.box('#6b3c22', [0, 0.015, 0], [1.12, 0.05, 1.8]);
    m.box('#3fa6b4', [0, 0.05, 0], [0.94, 0.04, 1.62]);
    for (const [x, z] of [
      [-0.2, -0.4],
      [0.16, 0.1],
      [-0.1, 0.5],
    ] as const)
      m.box('#c6f2ee', [x, 0.075, z], [0.05, 0.02, 0.42]);
  },
  go(m) {
    m.lathe(
      ['#9a5a2c', '#d99a55'],
      [0, 0, 0],
      [
        [0, 0],
        [0.95, 0.01],
        [0.7, 0.5],
        [0, 0.56],
      ],
      { flat: true },
      9,
    );
    m.lathe(
      '#9fb648',
      [0, 0.5, 0],
      [
        [0, 0],
        [0.7, 0.01],
        [0.6, 0.12],
        [0, 0.13],
      ],
      { flat: true },
      9,
    );
  },
};

const SIZE = 176;
const taken = new Map<string, string>();
let studio: { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera } | null = null;

function open() {
  if (studio) return studio;
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  const scene = new Scene();
  const sun = new DirectionalLight('#fff0cf', 3.1);
  sun.position.set(2, 5, 4);
  scene.add(sun, new HemisphereLight(new Color('#fff4e0'), new Color('#8a5a48'), 1.7));
  studio = { renderer, scene, camera: new PerspectiveCamera(20, 1, 0.1, 60) };
  return studio;
}

const film = jointed({ rim: { value: 0.35 } }, false);

/** `turn`: about the upright axis; models look along +x. */
function take(key: string, shapes: () => BufferGeometry[], turn: number, pitch = 0.42): string {
  const old = taken.get(key);
  if (old) return old;
  const { renderer, scene, camera } = open();
  const meshes = shapes().map((shape) => new Mesh(shape, film));
  const ball = new Sphere();
  for (const mesh of meshes) {
    mesh.geometry.computeBoundingSphere();
    if (mesh.geometry.boundingSphere) ball.union(mesh.geometry.boundingSphere);
    scene.add(mesh);
  }
  const { center, radius } = ball.isEmpty() ? new Sphere(undefined, 1) : ball;
  const far = (radius * 0.82) / Math.sin((camera.fov * Math.PI) / 360);
  camera.position.set(
    center.x + Math.cos(turn) * Math.cos(pitch) * far,
    center.y + Math.sin(pitch) * far,
    center.z + Math.sin(turn) * Math.cos(pitch) * far,
  );
  camera.lookAt(center);
  renderer.render(scene, camera);
  for (const mesh of meshes) {
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  const url = renderer.domElement.toDataURL('image/png');
  taken.set(key, url);
  return url;
}

export const foePicture = (kind: number) =>
  take(`foe${kind}`, () => [sculpt(foeOf(kind).id)], 0.62, foeOf(kind).gait === 'swim' ? 0.7 : 0.4);
export const armPicture = (id: ArmId) => take(`arm-${id}`, () => [shapeOf(MAIN[id])], 0.95, 0.6);
export function buildPicture(id: BuildId) {
  const lump = LUMPS[id];
  return take(
    `build-${id}`,
    () => {
      if (!lump) return id === 'choi' ? [shapeOf(WORKS.choi), archerShape()] : [shapeOf(WORKS[id])];
      const clay = new Clay();
      lump(clay);
      return [clay.build()];
    },
    id === 'chieng' ? 0.5 : 1.05,
    lump || id === 'chong' || id === 'dau' ? 0.75 : 0.42,
  );
}

/** Takes the pictures while nothing else goes on, a few at a time, and then gives the studio back. */
export function takeAll(done: () => void) {
  const jobs = [
    ...ARM_IDS.map((id) => () => armPicture(id)),
    ...BUILD_IDS.map((id) => () => buildPicture(id)),
    ...FOES.map((_, kind) => () => foePicture(kind)),
  ];
  const next = () => {
    const job = jobs.shift();
    if (!job) {
      studio?.renderer.dispose();
      studio?.renderer.forceContextLoss();
      studio = null;
      done();
      return;
    }
    job();
    window.setTimeout(next, 30);
  };
  next();
}
