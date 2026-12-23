/**
 * Both fleets and all else that is solid, as one mesh: ten ships sculpted in code (each along +x,
 * its bow at +x, centred, the waterline at y = 0), the light on the rock between the seas, the shell
 * in flight, the flying squad and the gulls. Every one of them (a `SOLID`) has its own pose, and a
 * ship breaks its back in the vertex shader. The same mesh drawn flat on the water is their shadow.
 */
import {
  DoubleSide,
  EqualStencilFunc,
  IncrementStencilOp,
  KeepStencilOp,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Vector4,
} from 'three';
import { FLEET } from '../server/game/model.js';
import { glsl, LIGHT, shared } from './light.js';
import { type Rib, Sculpt, type Vec } from './sculpt.js';

/** Ships 0-4 are home's and 5-9 the enemy's, both in `FLEET` order; then the rest. */
export const SOLID = { enemy: 5, rock: 10, shell: 11, squad: 12, gulls: 13 } as const;
const SOLIDS = 14;

interface Paint {
  side: string;
  foot: string;
  rail: string;
  deck: string;
  house: string;
  roof: string;
  dark: string;
  glass: string;
  mark: string;
  sub: string;
  subDeck: string;
}

const HOME: Paint = {
  side: '#9fb4bf',
  foot: '#a8382f',
  rail: '#dfe8ea',
  deck: '#c89a62',
  house: '#d3dde0',
  roof: '#f4f7f5',
  dark: '#4a6070',
  glass: '#173a50',
  mark: '#ffffff',
  sub: '#2f6d80',
  subDeck: '#24576a',
};
const ENEMY: Paint = {
  side: '#6d6760',
  foot: '#5f2119',
  rail: '#a59b8d',
  deck: '#96543f',
  house: '#8f877b',
  roof: '#b9ae9d',
  dark: '#37322f',
  glass: '#1a1512',
  mark: '#ffb43a',
  sub: '#5a3f3c',
  subDeck: '#43302e',
};

/** The ribs of a hull `length` long and `beam` wide, `full` how far forward it keeps its width. */
function ribs(length: number, beam: number, top: number, full = 0.4): Rib[] {
  return [-1, -0.93, -0.78, -0.4, 0, 0.3, 0.5, 0.66, 0.8, 0.91, 1].map((u) => {
    const fore = Math.max(0, (u - full * 0.6) / (1 - full * 0.6));
    const aft = Math.max(0, (-u - 0.75) / 0.25);
    const wide = (1 - fore ** 2.3) * (1 - 0.32 * aft ** 2);
    return {
      x: (u * length) / 2,
      deck: Math.max(0.008, (beam / 2) * wide),
      water: Math.max(0.004, (beam / 2) * wide * (0.92 - 0.3 * fore)),
      top: top * (1 + 0.5 * fore ** 2 + 0.05 * aft),
    };
  });
}

/** A gun house with its barrels towards `dir`, training slowly from side to side. */
function guns(s: Sculpt, p: Paint, x: number, y: number, dir: 1 | -1, scale = 1, barrels = 2) {
  s.joined('train', x, 0, () => {
    s.post([x, y, 0], 0.15 * scale, 0.05 * scale, p.dark);
    s.box(
      [x - 0.01 * dir, y + 0.05 * scale, 0],
      [0.27 * scale, 0.09 * scale, 0.25 * scale],
      p.house,
      p.roof,
      0.22,
    );
    for (let i = 0; i < barrels; i++) {
      const z = (i - (barrels - 1) / 2) * 0.075 * scale;
      s.box(
        [x + 0.25 * scale * dir, y + 0.085 * scale, z],
        [0.27 * scale, 0.032 * scale, 0.034 * scale],
        p.dark,
      );
    }
  });
}

function funnel(s: Sculpt, p: Paint, x: number, y: number, scale = 1) {
  s.post([x, y, 0], 0.1 * scale, 0.17 * scale, p.house, p.house, 0.1);
  s.post([x, y + 0.17 * scale, 0], 0.092 * scale, 0.05 * scale, p.dark, '#120f0e', 0.05);
}

function mast(s: Sculpt, p: Paint, x: number, y: number, high: number) {
  s.box([x, y, 0], [0.03, high, 0.03], p.dark);
  s.joined('spin', x, 0, () => s.box([x, y + high, 0], [0.05, 0.06, 0.26], p.mark));
}

function jet(s: Sculpt, body: string, wing: string, scale = 1) {
  const k = scale;
  s.prism(
    [
      [-0.13 * k, -0.02 * k],
      [0.08 * k, -0.026 * k],
      [0.17 * k, 0],
      [0.08 * k, 0.026 * k],
      [-0.13 * k, 0.02 * k],
    ],
    0,
    0.05 * k,
    body,
    body,
    0.2,
  );
  for (const d of [1, -1]) {
    const flat: [number, number][] = [
      [0.06 * k, 0.015 * k * d],
      [-0.05 * k, 0.15 * k * d],
      [-0.09 * k, 0.15 * k * d],
      [-0.06 * k, 0.015 * k * d],
    ];
    s.prism(d > 0 ? flat : flat.reverse(), 0.015 * k, 0.03 * k, wing);
    const tail: [number, number][] = [
      [-0.09 * k, 0.01 * k * d],
      [-0.13 * k, 0.065 * k * d],
      [-0.155 * k, 0.065 * k * d],
      [-0.14 * k, 0.01 * k * d],
    ];
    s.prism(d > 0 ? tail : tail.reverse(), 0.02 * k, 0.035 * k, wing);
  }
}

function carrier(s: Sculpt, p: Paint, length: number) {
  s.hull(ribs(length * 0.97, 0.58, 0.17, 0.75), p);
  const h = length / 2;
  const deck: [number, number][] = [
    [-h, -0.3],
    [-h * 0.55, -0.42],
    [h * 0.32, -0.42],
    [h * 0.62, -0.28],
    [h * 0.99, -0.2],
    [h * 0.99, 0.2],
    [h * 0.66, 0.33],
    [-h * 0.3, 0.37],
    [-h, 0.33],
  ];
  const top = 0.27;
  s.prism(deck, 0.19, top, p.side, p.dark);
  const line = (x: number, z: number, w: number, d: number, color = p.mark) =>
    s.box([x, top, z], [w, 0.006, d], color);
  // The runway: edges and a broken middle line, the landing threshold, two lifts.
  for (let i = 0; i < 8; i++) line(-h * 0.8 + i * 0.52, -0.08, 0.26, 0.028);
  line(0, -0.25, length * 0.84, 0.014);
  line(0, 0.1, length * 0.9, 0.014);
  for (let i = 0; i < 4; i++) line(-h * 0.93, -0.2 + i * 0.08, 0.16, 0.035);
  for (const x of [-h * 0.45, h * 0.52]) {
    line(x, 0.21, 0.34, 0.18, p.house);
    line(x, 0.21, 0.31, 0.15, p.side);
  }
  // The island, starboard.
  const x = h * 0.12;
  s.put([x, top, 0.27], () => {
    s.box([0, 0, 0], [0.72, 0.13, 0.17], p.house, p.roof);
    s.box([0.1, 0.13, 0], [0.38, 0.1, 0.15], p.glass, p.roof, 0.05);
    s.box([-0.2, 0.13, 0], [0.16, 0.14, 0.12], p.dark, '#120f0e', 0.1);
    s.box([0.06, 0.23, 0], [0.03, 0.16, 0.03], p.dark);
    s.joined('spin', 0.06, 0, () => s.box([0.06, 0.39, 0], [0.05, 0.07, 0.24], p.mark));
  });
  for (const [px, pz, turn] of [
    [-h * 0.72, 0.2, 0.7],
    [-h * 0.6, 0.2, 0.7],
    [h * 0.36, 0.2, 0.5],
    [h * 0.72, -0.05, 0],
    [h * 0.3, -0.33, 0.35],
  ] as const) {
    s.put([px, top + 0.01, pz], () => jet(s, p.roof, p.rail, 0.95), turn);
  }
}

function battleship(s: Sculpt, p: Paint, length: number) {
  s.hull(ribs(length, 0.72, 0.18, 0.35), p);
  const h = length / 2;
  const y = 0.19;
  guns(s, p, h * 0.56, y + 0.02, 1, 1.15, 3);
  s.post([h * 0.28, y, 0], 0.17, 0.09, p.house);
  guns(s, p, h * 0.28, y + 0.09, 1, 1.15, 3);
  guns(s, p, -h * 0.62, y, -1, 1.15, 3);
  s.box([-h * 0.12, y, 0], [1.25, 0.1, 0.44], p.house, p.rail, 0.06);
  s.box([h * 0.04, y + 0.1, 0], [0.42, 0.14, 0.3], p.house, p.roof, 0.08);
  s.box([h * 0.06, y + 0.24, 0], [0.26, 0.09, 0.24], p.glass, p.roof, 0.05);
  mast(s, p, h * 0.03, y + 0.33, 0.12);
  funnel(s, p, -h * 0.15, y + 0.1, 1.15);
  funnel(s, p, -h * 0.32, y + 0.1, 1);
  for (const x of [h * 0.06, -h * 0.1, -h * 0.26]) {
    for (const z of [0.25, -0.25]) {
      s.box([x, y + 0.06, z], [0.14, 0.06, 0.09], p.roof, p.roof, 0.2);
      s.box([x + 0.1, y + 0.08, z * 1.05], [0.12, 0.02, 0.02], p.dark);
    }
  }
}

function cruiser(s: Sculpt, p: Paint, length: number) {
  s.hull(ribs(length, 0.62, 0.17, 0.3), p);
  const h = length / 2;
  const y = 0.18;
  guns(s, p, h * 0.52, y + 0.02, 1, 0.98);
  guns(s, p, -h * 0.64, y, -1, 0.98);
  s.box([-h * 0.06, y, 0], [0.98, 0.09, 0.38], p.house, p.rail, 0.06);
  s.box([h * 0.14, y + 0.09, 0], [0.32, 0.13, 0.26], p.house, p.roof, 0.08);
  s.box([h * 0.16, y + 0.22, 0], [0.2, 0.07, 0.2], p.glass, p.roof, 0.05);
  mast(s, p, h * 0.1, y + 0.29, 0.1);
  funnel(s, p, -h * 0.16, y + 0.09, 1.05);
  for (const z of [0.14, -0.14])
    s.box([-h * 0.34, y + 0.09, z], [0.24, 0.05, 0.08], p.mark, p.mark, 0.25);
}

function submarine(s: Sculpt, p: Paint, length: number) {
  const h = length / 2;
  const skin = { side: p.sub, foot: p.sub, rail: p.sub, deck: p.subDeck };
  const body = [-1, -0.9, -0.7, -0.4, 0, 0.4, 0.7, 0.88, 0.97, 1].map((u) => {
    const round = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** (u > 0 ? 4 : 2.2)));
    return {
      x: u * h,
      deck: Math.max(0.01, 0.17 * round),
      water: Math.max(0.01, 0.27 * round),
      top: 0.02 + 0.1 * round,
    };
  });
  s.hull(body, skin);
  s.box([0.02, 0.12, 0], [length * 0.62, 0.022, 0.13], p.house, p.rail);
  s.prism(
    [
      [-0.3, -0.03],
      [0.02, -0.085],
      [0.24, -0.04],
      [0.29, 0],
      [0.24, 0.04],
      [0.02, 0.085],
      [-0.3, 0.03],
    ].map(([x, z]) => [(x as number) + h * 0.2, z as number] as const),
    0.12,
    0.38,
    p.sub,
    p.house,
    0.06,
  );
  s.box([h * 0.25, 0.24, 0], [0.15, 0.02, 0.46], p.sub, p.mark);
  s.box([h * 0.18, 0.38, 0], [0.03, 0.15, 0.03], p.dark, p.mark);
  s.box([-h * 0.9, 0.02, 0], [0.2, 0.2, 0.03], p.sub, p.mark);
  s.box([-h * 0.88, 0.05, 0], [0.15, 0.02, 0.44], p.sub, p.sub);
  for (const x of [h * 0.62, -h * 0.4]) s.post([x, 0.13, 0], 0.055, 0.012, p.mark, p.subDeck, 0.1);
}

function destroyer(s: Sculpt, p: Paint, length: number) {
  s.hull(ribs(length, 0.54, 0.15, 0.2), p);
  const h = length / 2;
  const y = 0.16;
  guns(s, p, h * 0.46, y + 0.02, 1, 0.82, 1);
  s.box([0, y, 0], [0.6, 0.08, 0.32], p.house, p.rail, 0.06);
  s.box([h * 0.14, y + 0.08, 0], [0.22, 0.12, 0.22], p.glass, p.roof, 0.08);
  mast(s, p, h * 0.06, y + 0.2, 0.08);
  funnel(s, p, -h * 0.17, y + 0.08, 0.9);
  s.box([-h * 0.68, y, 0], [0.38, 0.02, 0.36], p.dark);
  for (const z of [0.07, -0.07]) s.box([-h * 0.68, y + 0.02, z], [0.2, 0.005, 0.03], p.mark);
  s.box([-h * 0.68, y + 0.02, 0], [0.03, 0.005, 0.12], p.mark);
}

const BUILDERS = [carrier, battleship, cruiser, submarine, destroyer];

/** The rock between the seas, with its light, its keeper's house and some green. */
function rock(s: Sculpt) {
  const stones: [number, number, number, number][] = [
    [0, 0, 2.1, 0.5],
    [-1.3, 1.1, 1.2, 0.3],
    [1.4, -1.0, 1.3, 0.35],
    [0.9, 1.5, 0.8, 0.22],
    [-1.1, -1.5, 0.9, 0.26],
    [2.6, 0.6, 0.35, 0.18],
    [-2.5, -0.3, 0.4, 0.2],
    [0.2, 2.9, 0.3, 0.14],
  ];
  for (const [n, [x, z, r, high]] of stones.entries()) {
    const ring = (k: number): [number, number][] =>
      Array.from({ length: 11 }, (_, i) => {
        const a = (i / 11) * Math.PI * 2;
        const w = r * k * (1 + 0.16 * Math.sin(i * 2.7 + n * 1.9) + 0.09 * Math.sin(i * 5.1 + n));
        return [x + Math.cos(a) * w, z + Math.sin(a) * w];
      });
    s.prism(ring(1.12), -0.3, high * 0.35, '#8b7f6d', '#c8b48a', 0.05);
    s.prism(ring(0.86), high * 0.3, high, '#8f8272', r > 0.7 ? '#6f9150' : '#a39581', 0.16);
  }
  const top = 0.5;
  s.post([0.1, top, -0.2], 0.4, 0.12, '#cfc6b4', '#e4dccb', 0.05, 12);
  for (let i = 0; i < 4; i++) {
    const r = 0.27 - i * 0.03;
    s.post(
      [0.1, top + 0.12 + i * 0.32, -0.2],
      r,
      0.32,
      i % 2 ? '#d5463a' : '#f6f3ea',
      '#eee',
      0.1,
      12,
    );
  }
  s.post([0.1, top + 1.4, -0.2], 0.24, 0.05, '#2c3a42', '#2c3a42', 0, 12);
  s.post([0.1, top + 1.45, -0.2], 0.13, 0.18, '#ffd98a', '#ffd98a', 0, 8);
  s.post([0.1, top + 1.63, -0.2], 0.18, 0.12, '#b5362c', '#d5463a', 0.75, 10);
  s.box([-0.75, top - 0.02, 0.45], [0.55, 0.22, 0.36], '#f1e8d3', '#f1e8d3');
  s.box([-0.75, top + 0.2, 0.45], [0.66, 0.14, 0.46], '#b5483a', '#c9584a', 0.5);
}

/** A shell, its nose at +x. */
function shell(s: Sculpt) {
  const ring = (x: number, r: number): Vec[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return [x, Math.cos(a) * r, Math.sin(a) * r];
    });
  const slices = [
    ring(-0.2, 0.05),
    ring(-0.17, 0.06),
    ring(0.04, 0.06),
    ring(0.13, 0.042),
    ring(0.2, 0.004),
  ];
  for (let i = 1; i < slices.length; i++) {
    const [a, b] = [slices[i - 1], slices[i]] as [Vec[], Vec[]];
    for (let k = 0; k < 8; k++) {
      const n = (k + 1) % 8;
      s.poly(
        [a[k], a[n], b[n], b[k]] as Vec[],
        i > 2 ? '#ffcf6b' : i === 1 ? '#ff8a3a' : '#c98a3c',
      );
    }
  }
  s.poly(slices[0] as Vec[], '#fff0b0');
}

function gull(s: Sculpt, at: Vec) {
  s.put(at, () => {
    s.box([0, 0, 0], [0.2, 0.05, 0.06], '#ffffff', '#ffffff', 0.3);
    s.joined('flap', 0, 0, () => {
      for (const d of [1, -1]) {
        const wing: [number, number][] = [
          [0.06, 0.02 * d],
          [0.0, 0.3 * d],
          [-0.05, 0.3 * d],
          [-0.05, 0.02 * d],
        ];
        s.prism(d > 0 ? wing : wing.reverse(), 0.02, 0.035, '#f4f7f8');
      }
    });
  });
}

const VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute vec3 joint;
  attribute float owner;
  uniform mat4 uPose[${SOLIDS}];
  // How burnt, how wrong, how lifted (below 0: how much of it the fog still hides), and how far
  // each half of a broken ship has turned up.
  uniform vec4 uLook[${SOLIDS}];
  varying vec3 vTint;
  varying vec3 vFace;
  varying vec3 vAt;
  varying vec3 vLook;
  varying float vHigh;
  vec3 stand(out vec3 face) {
    int id = int(owner + 0.5);
    vec4 look = uLook[id];
    vec3 p = position;
    face = normal;
    float turn = joint.z < 0.5 ? 0.0
      : joint.z < 1.5 ? uTime * 1.7
      : joint.z < 2.5 ? sin(uTime * 0.45 + joint.x * 2.3 + owner) * 0.3
      : 0.0;
    if (joint.z > 2.5) {
      float beat = sin(uTime * 7.0 + owner + joint.x * 3.0) * 0.55 * smoothstep(-0.5, 0.4, sin(uTime * 0.8 + joint.x));
      p.y += abs(p.z - joint.y) * beat;
    } else if (turn != 0.0) {
      turn *= 1.0 - look.x;
      float c = cos(turn);
      float s = sin(turn);
      vec2 off = p.xz - joint.xy;
      p.xz = joint.xy + vec2(c * off.x + s * off.y, c * off.y - s * off.x);
      face.xz = vec2(c * face.x + s * face.z, c * face.z - s * face.x);
    }
    vHigh = p.y;
    if (look.w > 0.0) {
      // The two halves hinge a little off the middle, and roll apart.
      float half_ = p.x > 0.12 ? 1.0 : -1.0;
      float a = look.w * half_;
      float x = p.x - 0.12;
      float c = cos(a);
      float s = sin(a);
      p = vec3(0.12 + c * x - s * p.y + half_ * look.w * 0.25, s * x + c * p.y, p.z);
      face = vec3(c * face.x - s * face.y, s * face.x + c * face.y, face.z);
      float r = look.w * 0.9 * half_;
      p.yz = vec2(cos(r) * p.y - sin(r) * p.z, sin(r) * p.y + cos(r) * p.z);
      face.yz = vec2(cos(r) * face.y - sin(r) * face.z, sin(r) * face.y + cos(r) * face.z);
    }
    vTint = tint;
    vLook = look.xyz;
    mat4 pose = uPose[id];
    face = normalize(mat3(pose) * face);
    return (pose * vec4(p, 1.0)).xyz;
  }
`;

export class Solids {
  readonly mesh: Mesh;
  readonly shadow: Mesh;
  private readonly pose = Array.from({ length: SOLIDS }, () => new Matrix4().makeScale(0, 0, 0));
  private readonly look = Array.from({ length: SOLIDS }, () => new Vector4(0, 0, 0, 0));

  constructor() {
    const s = new Sculpt();
    for (const [side, paint] of [HOME, ENEMY].entries()) {
      for (const [ship, { size }] of FLEET.entries()) {
        s.id = side * SOLID.enemy + ship;
        BUILDERS[ship]?.(s, paint, size - 0.16);
      }
    }
    s.id = SOLID.rock;
    rock(s);
    s.id = SOLID.shell;
    shell(s);
    s.id = SOLID.squad;
    for (const [x, z] of [
      [0.9, 0],
      [0, 0.85],
      [0, -0.85],
    ] as const)
      s.put([x, 0, z], () => jet(s, '#f4f7f5', '#d5463a', 3.4));
    s.id = SOLID.gulls;
    for (const at of [
      [0, 0, 0],
      [-0.7, 0.2, 0.55],
      [-0.9, -0.1, -0.6],
    ] as const)
      gull(s, at);
    const geometry = s.build();
    const uniforms = { ...shared, uPose: { value: this.pose }, uLook: { value: this.look } };

    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms,
        side: DoubleSide,
        // What counts as transparent is drawn in `renderOrder`: after the charts.
        transparent: true,
        vertexShader: /* glsl */ `
          uniform float uTime;
          ${VERTEX}
          void main() {
            vec3 at = stand(vFace);
            vAt = at;
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${LIGHT}
          varying vec3 vTint;
          varying vec3 vFace;
          varying vec3 vAt;
          varying vec3 vLook;
          varying float vHigh;
          void main() {
            if (vLook.z < 0.0 && texture2D(uNoise, vAt.xz * 0.33).b * 0.6 + 0.2 < -vLook.z) discard;
            vec3 n = normalize(vFace);
            vec3 v = normalize(cameraPosition - vAt);
            if (dot(n, v) < 0.0) n = -n;
            float sun = max(dot(n, uSun), 0.0);
            vec3 base = mix(vTint, ${glsl('#d8432e')} * (0.4 + dot(vTint, vec3(0.5))), vLook.y * 0.75);
            vec4 grime = texture2D(uNoise, vAt.xz * 0.6 + vAt.y * 0.4);
            base = mix(base, vec3(dot(base, vec3(0.3, 0.5, 0.2)) * 0.6), vLook.x);
            base = mix(base, ${glsl('#3a3634')} * (0.35 + grime.b * 1.3), vLook.x * (0.62 + 0.25 * grime.a));
            float hollow = mix(0.68, 1.0, smoothstep(-0.02, 0.26, vHigh));
            vec3 col = base * (sun * 1.18 * ${glsl('#fff0d2')} + mix(${glsl('#5d86a0')}, ${glsl('#bcd8ea')}, n.y * 0.5 + 0.5) * 0.62) * hollow;
            col += ${glsl('#fff2d8')} * pow(max(dot(n, normalize(v + uSun)), 0.0), 40.0) * 0.16 * (1.0 - vLook.x);
            col += ${glsl('#9fe8ff')} * max(vLook.z, 0.0) * 0.1;
            // Below the waterline the sea takes it, with a broken white line where they meet.
            float under = 1.0 - exp(min(vAt.y, 0.0) * 9.0);
            col = mix(col, ${glsl('#0c5878')}, under * 0.6);
            float wet = texture2D(uNoise, vAt.xz * 0.9 + uTime * 0.02).b;
            float foam = smoothstep(0.05, 0.0, abs(vAt.y - 0.015 - (wet - 0.5) * 0.06));
            col = mix(col, vec3(0.92, 0.98, 1.0), foam * 0.8 * (1.0 - smoothstep(0.25, 0.7, abs(n.y))) * (1.0 - max(vLook.z, 0.0)));
            col = mix(col, ${glsl('#cfdde1')}, clamp(-vLook.z * 1.2, 0.0, 0.85));
            col = mooded(col, vAt);
            gl_FragColor = vec4(col, 1.0 - under * 0.96);
            #include <colorspace_fragment>
          }`,
      }),
    );
    // Counted in the stencil, so shadows that overlap do not darken twice.
    this.shadow = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms,
        side: DoubleSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        stencilWrite: true,
        stencilRef: 0,
        stencilFunc: EqualStencilFunc,
        stencilZPass: IncrementStencilOp,
        stencilFail: KeepStencilOp,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uSun;
          varying vec3 vFace;
          ${VERTEX.replace('varying vec3 vFace;', '')}
          void main() {
            vec3 at = stand(vFace);
            at.xz -= uSun.xz / uSun.y * max(at.y, 0.0);
            gl_Position = projectionMatrix * viewMatrix * vec4(at.x, 0.0, at.z, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vLook;
          void main() {
            if (vLook.z < -0.5) discard;
            gl_FragColor = vec4(0.0, 0.035, 0.08, 0.42);
          }`,
      }),
    );
    for (const [order, mesh] of [
      [3, this.shadow],
      [4, this.mesh],
    ] as const) {
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
    }
  }

  /** Where solid `id` is; write its pose into the matrix. */
  at(id: number) {
    return this.pose[id] as Matrix4;
  }

  hide(id: number) {
    this.at(id).makeScale(0, 0, 0);
  }

  /** `char` how burnt, `bad` how red, `lifted` in the hand (below 0: in the fog), `bend` how broken. */
  paint(id: number, char: number, bad: number, lifted: number, bend: number) {
    this.look[id]?.set(char, bad, lifted, bend);
  }
}
