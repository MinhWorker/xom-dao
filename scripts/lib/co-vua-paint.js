// Cờ Vua's painter, run in headless Chromium by `co-vua-art.mjs`: models the pieces, the board and
// the coffee on the table in Three.js and renders each under many small lights (soft shadows and
// ambient shade), as sprites of one parallel view. `VIEW`, `CELL` and the sheet layouts are mirrored
// by the client's `client/sprites.ts`.
import * as THREE from 'three';

/** The parallel view: one unit is one square; a height is `RISE` tall on screen, a depth `DEPTH`. */
export const VIEW = { rise: 0.6, depth: 0.8 };
export const KINDS = 'pnbrqk';
/** Sprite cells, in squares: `w` × `h`, the piece's foot `foot` above the bottom; `px` per square. */
export const CELL = {
  piece: { w: 1.1, h: 1.6, foot: 0.42, px: 200 },
  tumble: { w: 2, h: 2, foot: 1, px: 104, frames: 12 },
  fall: { w: 3.1, h: 1.9, foot: 0.5, px: 128, frames: 16 },
  shadow: { w: 2.6, h: 1.8, foot: 0.75, px: 56 },
};

const canvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.setClearColor(0, 0);

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// ---- Textures -------------------------------------------------------------------------------

function painted(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Straight-grained wood: a base colour, long wavering streaks and short pores. */
function wood(seed, base, dark, light, { streaks = 120, pores = 900, wave = 10 } = {}) {
  return painted(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const rings = r() * 0.02 + 0.012;
    for (let k = 0; k < streaks; k++) {
      const x0 = r() * w;
      g.strokeStyle = r() < 0.6 ? dark : light;
      g.globalAlpha = 0.05 + r() * 0.2;
      g.lineWidth = 0.6 + r() * r() * 9;
      g.beginPath();
      const phase = r() * 6;
      const amp = wave * (0.4 + r() * 0.6);
      for (let y = -8; y <= h + 8; y += 8) {
        const x = x0 + Math.sin(y * rings * 0.7 + phase) * amp + Math.sin(y * 0.031 + phase) * 1.5;
        if (y < 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = dark;
    for (let k = 0; k < pores; k++) {
      g.globalAlpha = 0.12 + r() * 0.28;
      g.fillRect(r() * w, r() * h, 0.8 + r() * 0.7, 3 + r() * 14);
    }
    g.globalAlpha = 1;
  });
}

// ---- Materials ------------------------------------------------------------------------------

const matte = (o) => new THREE.MeshPhysicalMaterial(o);
const boxwood = wood(11, '#fbe0b2', '#d8a868', '#fff2d6', { streaks: 60, pores: 200 });
const ebony = wood(12, '#2c1c17', '#0d0706', '#5c3826', { streaks: 70, pores: 300 });
const MATERIALS = {
  white: matte({ map: boxwood, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.16 }),
  black: matte({ map: ebony, roughness: 0.36, clearcoat: 0.85, clearcoatRoughness: 0.12 }),
  brass: matte({ color: '#e0ad4e', metalness: 1, roughness: 0.27 }),
  groove: {
    white: matte({ color: '#6e4a24', roughness: 0.8 }),
    black: matte({ color: '#080505', roughness: 0.9 }),
  },
};

// ---- Pieces ---------------------------------------------------------------------------------

/** Points of a profile: `[radius, height]` corners, `ring(r, y, h, out)` a rounded bead and
 * `curve(...)` a smooth run through points. */
/** How fine the models are: less for the small sprites that turn. */
let detail = 1;

function profile(...parts) {
  const out = [];
  for (const part of parts)
    for (const [r, y] of part) out.push(new THREE.Vector2(Math.max(r, 0.0005), y));
  return out;
}
const at = (r, y) => [[r, y]];
/** A bead from height `y` to `y + h`, standing `out` proud of radius `r`. */
const ring = (r, y, h, out) =>
  Array.from({ length: 13 }, (_, i) => {
    const a = (Math.PI * i) / 12;
    return [r + Math.sin(a) * out, y + ((1 - Math.cos(a)) / 2) * h];
  });
const curve = (...points) =>
  new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)))
    .getPoints(points.length * 10)
    .map((p) => [p.x, p.y]);

const lathe = (points, seg = 128) => new THREE.LatheGeometry(points, seg);

/** The turned foot every piece stands on, `r` wide; ends at height `0.3 * k` and radius `neck`. */
const foot = (r, k, neck) => [
  at(0, 0),
  at(r * 0.96, 0),
  ...[ring(r * 0.95, 0.005, 0.085 * k, r * 0.05)],
  curve([r * 0.93, 0.095 * k], [r * 0.9, 0.12 * k], [r * 0.78, 0.17 * k], [r * 0.7, 0.2 * k]),
  ring(r * 0.68, 0.2 * k, 0.05 * k, r * 0.05),
  curve([r * 0.66, 0.255 * k], [(r * 0.6 + neck) / 2, 0.32 * k], [neck, 0.44 * k]),
];

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A thin brass band around radius `r` at height `y`. */
const band = (r, y, h = 0.022, out = 0.012) =>
  mesh(lathe(profile(at(r * 0.8, y), ring(r, y, h, out), at(r * 0.8, y + h))), MATERIALS.brass);

const BUILD = {
  p(body) {
    const r = 0.29;
    return [
      mesh(
        lathe(
          profile(
            ...foot(r, 0.95, 0.115),
            curve([0.115, 0.42], [0.095, 0.52], [0.1, 0.6]),
            ring(0.12, 0.6, 0.05, 0.05),
            curve([0.1, 0.655], [0.09, 0.675]),
            Array.from({ length: 28 }, (_, i) => {
              const a = -1.08 + ((Math.PI / 2 + 1.08) * i) / 27;
              return [Math.cos(a) * 0.182, 0.815 + Math.sin(a) * 0.182];
            }),
          ),
        ),
        body,
      ),
      band(0.205, 0.2),
    ];
  },
  r(body) {
    const r = 0.335;
    const parts = [
      mesh(
        lathe(
          profile(
            ...foot(r, 1.05, 0.195),
            curve([0.195, 0.46], [0.172, 0.6], [0.18, 0.72]),
            ring(0.19, 0.72, 0.045, 0.045),
            curve([0.2, 0.765], [0.24, 0.8], [0.262, 0.84]),
            at(0.268, 0.86),
            at(0.268, 0.93),
            at(0.262, 0.94),
            at(0.19, 0.94),
            at(0.18, 0.935),
            at(0.175, 0.86),
            at(0, 0.85),
          ),
        ),
        body,
      ),
      band(0.24, 0.22),
    ];
    // Six battlements.
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Shape();
      const a = 0.36;
      s.absarc(0, 0, 0.268, -a, a, false);
      s.absarc(0, 0, 0.19, a, -a, true);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.1,
        bevelEnabled: true,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        bevelSegments: 2,
        curveSegments: 14,
      });
      g.rotateX(-Math.PI / 2);
      const m = mesh(g, body, 0, 0.935, 0);
      m.rotation.y = (i / 6) * Math.PI * 2 + Math.PI / 6;
      parts.push(m);
    }
    return parts;
  },
  b(body, colour) {
    const r = 0.325;
    const mitre = lathe(
      profile(
        curve(
          [0.07, 0.86],
          [0.135, 0.9],
          [0.172, 0.99],
          [0.158, 1.1],
          [0.1, 1.215],
          [0.045, 1.275],
          [0.02, 1.29],
        ).flatMap((p, i, all) => {
          const q = all[i + 1] ?? p;
          return [0, 1, 2, 3].map((k) => [
            p[0] + ((q[0] - p[0]) * k) / 4,
            p[1] + ((q[1] - p[1]) * k) / 4,
          ]);
        }),
      ),
      Math.round(640 * detail),
    );
    // The slit: the skin sinks along a slanted plane, on the right side.
    const p = mitre.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const d = Math.abs((y - 1.1) * 0.72 - (x - 0.07) * 0.72);
      if (x > -0.02 && d < 0.021) {
        const k = 0.62;
        p.setXYZ(i, x * k, y, z * k);
      }
    }
    mitre.computeVertexNormals();
    return [
      mesh(
        lathe(
          profile(
            ...foot(r, 1.05, 0.13),
            curve([0.13, 0.46], [0.1, 0.62], [0.105, 0.74]),
            ring(0.12, 0.74, 0.045, 0.07),
            curve([0.12, 0.787], [0.1, 0.8]),
            ring(0.1, 0.8, 0.035, 0.045),
            at(0.08, 0.84),
            at(0.07, 0.87),
          ),
        ),
        body,
      ),
      mesh(mitre, body),
      mesh(
        new THREE.SphereGeometry(0.135, 48, 32).scale(1, 0.98, 1),
        MATERIALS.groove[colour],
        0,
        1.03,
        0,
      ),
      mesh(new THREE.SphereGeometry(0.045, 32, 20), body, 0, 1.325, 0),
      band(0.232, 0.22),
    ];
  },
  q(body) {
    const r = 0.355;
    const crown = lathe(
      profile(
        curve([0.09, 1.0], [0.12, 1.06], [0.168, 1.17], [0.222, 1.3]),
        at(0.226, 1.312),
        at(0.215, 1.316),
        curve([0.19, 1.29], [0.14, 1.26]),
        curve([0.13, 1.262], [0.1, 1.32], [0.05, 1.35], [0, 1.36]),
      ),
      240,
    );
    // Nine scallops cut the coronet's rim.
    const p = crown.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const rad = Math.hypot(x, z);
      if (rad < 0.16) continue;
      const up = Math.min(1, Math.max(0, (y - 1.18) / 0.12));
      p.setY(i, y - up * 0.055 * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 9)));
    }
    crown.computeVertexNormals();
    const parts = [
      mesh(
        lathe(
          profile(
            ...foot(r, 1.1, 0.15),
            curve([0.15, 0.48], [0.105, 0.7], [0.11, 0.86]),
            ring(0.125, 0.86, 0.045, 0.08),
            curve([0.13, 0.907], [0.11, 0.925]),
            ring(0.11, 0.925, 0.035, 0.05),
            at(0.09, 0.965),
            at(0.09, 1.01),
          ),
        ),
        body,
      ),
      mesh(crown, body),
      mesh(new THREE.SphereGeometry(0.05, 32, 20), MATERIALS.brass, 0, 1.4, 0),
      band(0.255, 0.23),
      band(0.108, 0.985, 0.03, 0.014),
    ];
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI * 2;
      parts.push(
        mesh(
          new THREE.SphereGeometry(0.024, 20, 14),
          MATERIALS.brass,
          Math.cos(a) * 0.217,
          1.325,
          Math.sin(a) * 0.217,
        ),
      );
    }
    return parts;
  },
  k(body) {
    const r = 0.365;
    const cross = new THREE.Shape();
    const [a, b] = [0.028, 0.062];
    // A cross pattée: arms that widen outward.
    const arm = 0.115;
    cross.moveTo(-b, -arm);
    for (const [x, y] of [
      [b, -arm],
      [a, -a],
      [arm, -b],
      [arm, b],
      [a, a],
      [b, arm],
      [-b, arm],
      [-a, a],
      [-arm, b],
      [-arm, -b],
      [-a, -a],
    ])
      cross.lineTo(x, y);
    const plate = new THREE.ExtrudeGeometry(cross, {
      depth: 0.045,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.012,
      bevelSegments: 3,
    }).translate(0, 0, -0.022);
    const parts = [
      mesh(
        lathe(
          profile(
            ...foot(r, 1.1, 0.165),
            curve([0.165, 0.48], [0.12, 0.72], [0.125, 0.92]),
            ring(0.14, 0.92, 0.05, 0.085),
            curve([0.145, 0.972], [0.125, 0.99]),
            ring(0.125, 0.99, 0.035, 0.05),
            curve([0.11, 1.03], [0.13, 1.1], [0.17, 1.22], [0.2, 1.32]),
            ring(0.198, 1.32, 0.04, 0.016),
            curve([0.19, 1.362], [0.13, 1.41], [0.06, 1.435], [0, 1.44]),
          ),
        ),
        body,
      ),
      mesh(plate, MATERIALS.brass, 0, 1.555, 0),
      mesh(new THREE.SphereGeometry(0.04, 24, 16), MATERIALS.brass, 0, 1.44, 0),
      band(0.262, 0.23),
      band(0.122, 1.045, 0.03, 0.012),
    ];
    // Leans back, so the window shines on its face.
    parts[1].rotation.set(-0.62, 0.2, 0);
    return parts;
  },
  n(body, colour) {
    const r = 0.335;
    const parts = [
      mesh(
        lathe(
          profile(
            ...foot(r, 1.0, 0.24).slice(0, -1),
            curve([r * 0.66, 0.255], [0.235, 0.29], [0.23, 0.31]),
            at(0.2, 0.33),
            at(0, 0.335),
          ),
        ),
        body,
      ),
      band(0.236, 0.205),
    ];
    const head = new THREE.Group();
    for (const m of horse(body, colour)) head.add(m);
    head.rotation.y = 0.42;
    head.position.y = 0.27;
    parts.push(head);
    return parts;
  },
};

/** The knight's head: its outline in 2D, puffed up to a rounded body whose half-thickness falls from
 * the chest to the muzzle, with the mane, cheek, eye socket, nostril and mouth carved in. */
function horse(body, colour) {
  const outline = new THREE.SplineCurve(
    [
      [0.235, 0],
      [0.262, 0.18],
      [0.262, 0.38],
      [0.215, 0.58],
      [0.12, 0.735],
      [0.045, 0.79],
      [0.03, 0.9],
      [-0.035, 0.815],
      [-0.085, 0.76],
      [-0.15, 0.665],
      [-0.235, 0.545],
      [-0.315, 0.455],
      [-0.335, 0.385],
      [-0.3, 0.325],
      [-0.235, 0.325],
      [-0.165, 0.375],
      [-0.085, 0.4],
      [-0.045, 0.375],
      [-0.075, 0.28],
      [-0.165, 0.17],
      [-0.215, 0.07],
      [-0.225, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  ).getPoints(260);
  const n = outline.length;
  /** Distance to the outline, positive inside. */
  const distance = (x, y) => {
    let best = Infinity;
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = outline[i];
      const b = outline[j];
      const [ex, ey, px, py] = [b.x - a.x, b.y - a.y, x - a.x, y - a.y];
      const t = Math.min(1, Math.max(0, (px * ex + py * ey) / (ex * ex + ey * ey || 1)));
      best = Math.min(best, (px - ex * t) ** 2 + (py - ey * t) ** 2);
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x)
        inside = !inside;
    }
    return (inside ? 1 : -1) * Math.sqrt(best);
  };
  const smooth = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const half = (x, y) => {
    const chest = 0.205 - 0.075 * smooth(0.05, 0.5, y);
    const muzzle = 0.088 + 0.02 * smooth(-0.24, -0.33, x);
    return chest + (muzzle - chest) * smooth(-0.02, -0.22, x) * smooth(0.2, 0.4, y);
  };
  const NX = Math.round(230 * detail);
  const NY = Math.round(330 * detail);
  const [x0, x1, y0, y1] = [-0.36, 0.29, -0.01, 0.92];
  const height = new Float32Array((NX + 1) * (NY + 1));
  for (let j = 0; j <= NY; j++)
    for (let i = 0; i <= NX; i++) {
      const x = x0 + ((x1 - x0) * i) / NX;
      const y = y0 + ((y1 - y0) * j) / NY;
      const d = y < 0.03 ? Math.min(0.25 - Math.abs(x), 1) : distance(x, y);
      if (d <= 0) {
        height[j * (NX + 1) + i] = -1;
        continue;
      }
      const T = half(x, y);
      const soft = 0.115;
      const u = Math.min(1, d / soft);
      let z = T * Math.sqrt(1 - (1 - u) ** 2);
      // The mane: a raised crest down the back of the neck, cut into locks.
      const crest = smooth(0.075, 0.045, d) * smooth(-0.02, 0.06, x) * smooth(0.02, 0.14, y);
      const lock = Math.abs(((((y * 11 - x * 5) % 1) + 1) % 1) - 0.5) * 2;
      z += crest * (0.012 - 0.03 * smooth(0.55, 1, lock));
      z -=
        0.016 *
        smooth(0.014, 0, Math.abs(d - 0.085)) *
        smooth(0.02, 0.09, x) *
        smooth(0.06, 0.16, y);
      // Cheek: a round jaw standing out behind the muzzle.
      const jaw = Math.hypot(x + 0.055, (y - 0.5) * 1.05);
      z += 0.026 * smooth(0.13, 0.085, jaw);
      z -= 0.014 * smooth(0.014, 0, Math.abs(jaw - 0.125)) * smooth(0.03, -0.05, x - 0.02);
      // Eye socket, nostril and mouth.
      z -= 0.026 * smooth(0.05, 0.02, Math.hypot(x + 0.085, (y - 0.655) * 1.2));
      z -= 0.035 * smooth(0.022, 0.008, Math.hypot(x + 0.29, (y - 0.42) * 0.8));
      const lip = y - (0.375 + (x + 0.33) * 0.16);
      z -= 0.03 * smooth(0.012, 0.002, Math.abs(lip)) * smooth(-0.17, -0.22, x);
      height[j * (NX + 1) + i] = Math.max(0.002, z);
    }
  const position = [];
  const index = [];
  for (const side of [1, -1]) {
    const base = position.length / 3;
    for (let j = 0; j <= NY; j++)
      for (let i = 0; i <= NX; i++)
        position.push(
          x0 + ((x1 - x0) * i) / NX,
          y0 + ((y1 - y0) * j) / NY,
          side * Math.max(0, height[j * (NX + 1) + i]),
        );
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const q = [
          j * (NX + 1) + i,
          j * (NX + 1) + i + 1,
          (j + 1) * (NX + 1) + i,
          (j + 1) * (NX + 1) + i + 1,
        ];
        if (q.every((k) => height[k] < 0)) continue;
        const [a, b, c, d] = q.map((k) => k + base);
        if (side > 0) index.push(a, b, d, a, d, c);
        else index.push(a, d, b, a, c, d);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      position.flatMap((_, k) => (k % 3 ? [] : [position[k] * 1.2, position[k + 1] * 1.2])),
      2,
    ),
  );
  g.setIndex(index);
  g.computeVertexNormals();
  const parts = [mesh(g, body)];
  for (const side of [1, -1]) {
    parts.push(
      mesh(new THREE.SphereGeometry(0.021, 20, 14), MATERIALS.brass, -0.085, 0.655, side * 0.092),
    );
    const ear = new THREE.ConeGeometry(0.036, 0.15, 20).scale(1, 1, 0.6);
    const m = mesh(ear, body, 0.03, 0.835, side * 0.052);
    m.rotation.set(side * 0.2, 0, -0.12);
    parts.push(m);
  }
  void colour;
  return parts;
}

const made = new Map();
/** A piece standing on the origin; the same object each time, so render one at a time. */
function piece(kind, colour) {
  const key = kind + colour + detail;
  if (!made.has(key)) made.set(key, assemble(kind, colour));
  const g = new THREE.Group();
  g.add(made.get(key));
  return g;
}

function assemble(kind, colour) {
  const g = new THREE.Group();
  for (const m of BUILD[kind](MATERIALS[colour], colour)) g.add(m);
  // Turned wood shows its grain once around.
  g.traverse((m) => {
    if (m.geometry?.type === 'LatheGeometry' && m.material.map) {
      const uv = m.geometry.attributes.uv;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, pos.getY(i) * 0.9);
    }
  });
  return g;
}

// ---- Light ----------------------------------------------------------------------------------

/** The lights: a broad warm window up and to the left, a sky dome and a little bounce. */
function lights(n, sun = 2.35, sky = 1.5, spread = 0.52) {
  const r = rng(77);
  const out = [];
  const key = new THREE.Vector3(-0.62, 1, -0.18).normalize();
  const n1 = Math.round(n * 0.4);
  for (let i = 0; i < n1; i++) {
    const v = key
      .clone()
      .addScaledVector(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), spread)
      .normalize();
    out.push({ v, rgb: [1, 0.9, 0.74].map((c) => (c * sun) / n1) });
  }
  const n2 = n - n1;
  for (let i = 0; i < n2; i++) {
    // Cosine-weighted dome, golden-angle spread.
    const u = (i + 0.5) / n2;
    const a = i * 2.39996;
    const s = Math.sqrt(u) * 0.985;
    const v = new THREE.Vector3(Math.cos(a) * s, Math.sqrt(1 - s * s), Math.sin(a) * s);
    const k = sky * (1 + 0.3 * v.z);
    out.push({ v, rgb: [0.8, 0.88, 1].map((c) => (c * k) / n2) });
  }
  // Shuffled so each pass mixes both.
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The room the lacquer and brass reflect: a dark café with a bright window and a pale ceiling. */
const environment = (() => {
  const s = new THREE.Scene();
  const box = (w, h, d, x, y, z, color) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    s.add(m);
    return m;
  };
  const c = (r, g, b) => new THREE.Color(r, g, b);
  box(20, 12, 20, 0, 2, 0, c(0.13, 0.1, 0.08));
  box(20, 0.1, 20, 0, -3.5, 0, c(0.2, 0.13, 0.08));
  for (let i = 0; i < 4; i++) box(0.2, 1.1, 5.6, -8, 2.2 + i * 1.5, -2, c(9, 7.6, 5.6));
  box(6, 0.2, 5, 2, 7.6, 0, c(1.7, 1.8, 2));
  box(9, 2.6, 0.2, 0, 3.2, 9.4, c(3.4, 2.7, 1.9));
  box(0.2, 5, 2, 8.5, 3, 4, c(1.8, 1.5, 1.2));
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(s, 0.02).texture;
})();

const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, k: { value: 1 }, tone: { value: 0 }, alpha: { value: 1 } },
    vertexShader:
      'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float k; uniform float tone; uniform float alpha; varying vec2 u;
      vec3 film(vec3 x){ x *= 1.0; return clamp((x*(2.2*x+0.1))/(x*(2.0*x+0.72)+0.12), 0.0, 1.0); }
      void main(){
        vec4 c = texture2D(map, u) * k;
        if (tone > 0.5) {
          float a = clamp(c.a, 0.0, 1.0);
          vec3 v = a > 0.001 ? c.rgb / a : vec3(0.0);
          v = pow(film(v), vec3(1.0/2.2));
          c = vec4(v * a, a);
        }
        gl_FragColor = vec4(c.rgb, c.a * alpha);
      }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  }),
);
const quadScene = new THREE.Scene().add(quad);

/**
 * Renders `object` in the parallel view into a canvas of `w` × `h` squares at `px` per square, the
 * world's origin `foot` above the bottom and in the middle (or at `left`). `n` lights, four a pass, the
 * camera nudged each pass (which also smooths the edges). With `raw` it returns the light itself.
 */
function render(
  object,
  {
    w,
    h,
    foot,
    px,
    n = 160,
    left = w / 2,
    radius = 2,
    map = 1024,
    raw = false,
    view,
    sun,
    sky,
    spread,
  },
) {
  const [W, H] = [Math.round(w * px), Math.round(h * px)];
  renderer.setSize(W, H, false);
  const type = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace };
  const one = new THREE.WebGLRenderTarget(W, H, type);
  const sum = new THREE.WebGLRenderTarget(W, H, type);
  const scene = new THREE.Scene().add(object);
  const camera = view ?? new THREE.OrthographicCamera(-left, w - left, h - foot, -foot, 0.1, 60);
  if (!view) {
    camera.position.set(0, VIEW.depth * 25, VIEW.rise * 25);
    camera.lookAt(0, 0, 0);
  }
  const rig = Array.from({ length: 4 }, () => {
    const l = new THREE.DirectionalLight();
    l.castShadow = true;
    l.shadow.mapSize.set(map, map);
    l.shadow.normalBias = (12 * radius) / (2 * map);
    l.shadow.bias = -0.0006;
    Object.assign(l.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: 0.5,
      far: 40,
    });
    l.shadow.camera.updateProjectionMatrix();
    scene.add(l, l.target);
    return l;
  });
  const all = lights(n, sun, sky, spread);
  const passes = Math.ceil(all.length / 4);
  const r = rng(5);
  const u = quad.material.uniforms;
  renderer.setRenderTarget(sum);
  renderer.clear();
  const add = (k, alpha = 1) => {
    renderer.setRenderTarget(sum);
    renderer.autoClear = false;
    u.map.value = one.texture;
    u.k.value = k;
    u.alpha.value = alpha;
    u.tone.value = 0;
    renderer.render(quadScene, quadCamera);
    renderer.autoClear = true;
  };
  // The lacquer reflects only the room (below): small lights would show as dots in it.
  const lacquer = new Map();
  scene.traverse((m) => m.material?.clearcoat && lacquer.set(m.material, m.material.clearcoat));
  for (const m of lacquer.keys()) m.clearcoat = 1e-4;
  for (let i = 0; i < passes; i++) {
    camera.setViewOffset(W, H, r() - 0.5, r() - 0.5, W, H);
    rig.forEach((l, k) => {
      const light = all[(i * 4 + k) % all.length];
      l.position.copy(light.v).multiplyScalar(15);
      // Each pass carries a share of the whole light, so the mean of the passes is the picture.
      l.color.setRGB(...light.rgb.map((c) => c * passes));
    });
    renderer.setRenderTarget(one);
    renderer.render(scene, camera);
    add(1 / passes);
  }
  if (!raw) {
    for (const [m, value] of lacquer) m.clearcoat = value;
    for (const l of rig) l.color.setRGB(0, 0, 0);
    scene.environment = environment;
    scene.environmentIntensity = SHINE;
    const calm = Math.max(3, Math.round(passes / 4));
    for (let i = 0; i < calm; i++) {
      camera.setViewOffset(W, H, r() - 0.5, r() - 0.5, W, H);
      renderer.setRenderTarget(one);
      renderer.render(scene, camera);
      // Its alpha would count the object twice.
      add(1 / calm, 0);
    }
  }
  for (const l of rig) l.dispose();
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  if (raw) {
    const data = new Uint16Array(W * H * 4);
    renderer.readRenderTargetPixels(sum, 0, 0, W, H, data);
    one.dispose();
    sum.dispose();
    return {
      W,
      H,
      light: (x, y) => THREE.DataUtils.fromHalfFloat(data[((H - 1 - y) * W + x) * 4 + 1]),
    };
  }
  renderer.setRenderTarget(null);
  u.map.value = sum.texture;
  u.k.value = u.alpha.value = 1;
  u.tone.value = 1;
  renderer.render(quadScene, quadCamera);
  out.getContext('2d').drawImage(canvas, 0, 0);
  one.dispose();
  sum.dispose();
  return out;
}
/** How strongly the room reflects. */
const SHINE = 0.46;

function sheet(cols, rows, cell, draw) {
  const [w, h] = [Math.round(cell.w * cell.px), Math.round(cell.h * cell.px)];
  const c = document.createElement('canvas');
  c.width = cols * w;
  c.height = rows * h;
  const g = c.getContext('2d');
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) g.drawImage(draw(col, row), col * w, row * h);
  return c;
}

const COLOURS = ['white', 'black'];
const N = { fine: 200, coarse: 72 };

/** The upright pieces: a column per kind, White above Black. */
function pieces(quality = 1) {
  detail = 1;
  return sheet(6, 2, CELL.piece, (col, row) =>
    render(piece(KINDS[col], COLOURS[row]), { ...CELL.piece, n: N.fine * quality }),
  );
}

/** The soft shadow each kind throws on the board, as black of varying alpha. */
function shadows(quality = 1) {
  detail = 0.4;
  const white = new THREE.MeshLambertMaterial({ color: '#fff' });
  const ground = () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), white);
    m.receiveShadow = true;
    // A hair under the foot, which would otherwise not darken what it stands on.
    m.position.y = -0.035;
    return m;
  };
  const size = { ...CELL.shadow, n: N.fine * quality, raw: true };
  const open = render(ground(), size);
  return sheet(6, 1, CELL.shadow, (col) => {
    const g = assemble(KINDS[col], 'white');
    g.traverse((m) => {
      if (m.isMesh)
        m.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    });
    const lit = render(new THREE.Group().add(ground(), g), size);
    const c = document.createElement('canvas');
    c.width = lit.W;
    c.height = lit.H;
    const ctx = c.getContext('2d');
    const image = ctx.createImageData(lit.W, lit.H);
    for (let y = 0; y < lit.H; y++)
      for (let x = 0; x < lit.W; x++) {
        const k = 1 - lit.light(x, y) / open.light(x, y);
        // Fades out before the cell's edge.
        const edge = Math.min(x, y, lit.W - 1 - x, lit.H - 1 - y) / 10;
        image.data[(y * lit.W + x) * 4 + 3] =
          Math.max(0, Math.min(1, k * 1.05 - 0.012)) * Math.min(1, edge) * 255;
      }
    ctx.putImageData(image, 0, 0);
    return c;
  });
}

/** Every piece turning over sideways about its middle, a row per kind and colour. */
function tumble(quality = 1) {
  detail = 0.4;
  const cell = CELL.tumble;
  const middle = { p: 0.45, n: 0.6, b: 0.62, r: 0.52, q: 0.68, k: 0.76 };
  return sheet(cell.frames, 12, cell, (col, row) => {
    const kind = KINDS[row % 6];
    const p = piece(kind, COLOURS[Math.floor(row / 6)]);
    p.position.y = -middle[kind];
    const spin = new THREE.Group().add(p);
    spin.rotation.z = (-col / cell.frames) * Math.PI * 2;
    return render(spin, { ...cell, n: N.coarse * quality, map: 512 });
  });
}

/** The kings falling on their side, from upright to lying to the right: White's row, then Black's. */
function fall(quality = 1) {
  detail = 0.6;
  const cell = CELL.fall;
  const r = 0.365;
  return sheet(cell.frames / 2, 4, cell, (col, row) => {
    const t = ((row % 2) * (cell.frames / 2) + col) / (cell.frames - 1);
    const p = piece('k', COLOURS[Math.floor(row / 2)]);
    p.position.x = -r;
    const tip = new THREE.Group().add(p);
    // Rolls over the foot's edge until the crown touches: a little past a right angle.
    tip.rotation.z = -t * (Math.PI / 2 + 0.115);
    tip.position.x = r;
    return render(tip, { ...cell, left: 0.75, n: N.coarse * quality, map: 512 });
  });
}

/** The board: 8 × 8 squares in a rosewood frame with a brass line. */
export const BOARD = { frame: 0.27, w: 9.1, h: 7.7, foot: 3.78, px: 216 };
function board(quality = 1) {
  return render(boardModel(), { ...BOARD, n: N.fine * quality, radius: 6.4 });
}

function boardModel() {
  const g = new THREE.Group();
  const lights = [21, 22, 23, 24].map((s) =>
    wood(s, '#c99a63', '#9a6a38', '#dcb581', { streaks: 90, pores: 500 }),
  );
  const darks = [31, 32, 33, 34].map((s) =>
    wood(s, '#5b3413', '#2c1506', '#7a4a20', { streaks: 110, pores: 900 }),
  );
  const r = rng(9);
  // Oiled, not lacquered: a flat sheen would grey the dark squares.
  const shine = { roughness: 0.62, specularIntensity: 0.35 };
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const set = (x + y) % 2 ? darks : lights;
      const map = set[Math.floor(r() * 4)].clone();
      map.repeat.set(0.5, 0.5);
      map.offset.set(r() * 0.5, r() * 0.5);
      map.needsUpdate = true;
      const tone = 0.92 + r() * 0.16;
      const m = mesh(
        new THREE.BoxGeometry(0.988, 0.1, 0.988),
        matte({ map, color: new THREE.Color(tone, tone, tone), ...shine }),
      );
      m.position.set(x - 3.5, -0.05, y - 3.5);
      g.add(m);
    }
  g.add(
    mesh(
      new THREE.BoxGeometry(8.2, 0.1, 8.2),
      matte({ color: '#2a150c', roughness: 0.7 }),
      0,
      -0.056,
      0,
    ),
  );
  const rim = wood(41, '#3f1705', '#170601', '#6b3009', { streaks: 90, pores: 700, wave: 5 });
  const f = BOARD.frame;
  for (let i = 0; i < 4; i++) {
    // A mitred moulding: rounded outside, falling to the brass line inside.
    const s = new THREE.Shape();
    s.moveTo(0.045, -0.34);
    s.lineTo(0.045, 0.012);
    s.quadraticCurveTo(0.055, 0.05, 0.09, 0.055);
    s.lineTo(f - 0.05, 0.055);
    s.quadraticCurveTo(f, 0.05, f, -0.01);
    s.lineTo(f, -0.34);
    const long = 8 + 2 * f;
    const e = new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false, curveSegments: 10 });
    e.translate(4, 0, -long / 2);
    const p = e.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, Math.sign(p.getZ(k)) * p.getX(k));
    e.computeVertexNormals();
    const uv = e.attributes.uv;
    for (let k = 0; k < uv.count; k++)
      uv.setXY(k, p.getX(k) * 0.9 + p.getY(k) * 0.9, p.getZ(k) * 0.16 + i * 0.3);
    const m = mesh(
      e,
      matte({
        map: rim,
        roughness: 0.4,
        clearcoat: 0.3,
        clearcoatRoughness: 0.2,
        specularIntensity: 0.6,
      }),
    );
    m.rotation.y = (i * Math.PI) / 2;
    g.add(m);
    const line = mesh(new THREE.BoxGeometry(0.034, 0.03, 8.08), MATERIALS.brass, 4.024, 0, 0);
    const turn = new THREE.Group().add(line);
    turn.rotation.y = (i * Math.PI) / 2;
    g.add(turn);
    // A brass corner, held by a stud.
    const c = new THREE.Shape();
    const [a, b] = [0.045, 0.62];
    c.moveTo(0, 0);
    c.lineTo(b, 0);
    c.quadraticCurveTo(b - 0.03, f * 0.62, b - 0.2, f - a);
    c.lineTo(f - a, f - a);
    c.lineTo(f - a, b - 0.2);
    c.quadraticCurveTo(f * 0.62, b - 0.03, 0, b);
    const corner = new THREE.ExtrudeGeometry(c, {
      depth: 0.012,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.01,
      bevelSegments: 2,
      curveSegments: 12,
    });
    corner.rotateX(Math.PI / 2);
    const cm = mesh(corner, MATERIALS.brass, -4 - f + 0.005, 0.078, -4 - f + 0.005);
    const stud = mesh(
      new THREE.SphereGeometry(0.03, 20, 12),
      MATERIALS.brass,
      -4 - f + 0.12,
      0.085,
      -4 - f + 0.12,
    );
    const cg = new THREE.Group().add(cm, stud);
    cg.rotation.y = (i * Math.PI) / 2;
    g.add(cg);
  }
  return g;
}

/** A cup of black coffee on its saucer with a phin's lid beside it. */
export const CUP = { w: 3.2, h: 2.7, foot: 1.35, px: 150 };
function cup(quality = 1) {
  return render(cupModel(), { ...CUP, n: N.fine * quality });
}

function cupModel() {
  const glaze = matte({
    color: '#efe9dc',
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
  });
  const blue = matte({
    color: '#234a86',
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
  });
  const g = new THREE.Group();
  g.add(
    mesh(
      lathe(
        profile(
          at(0, 0),
          at(0.6, 0),
          curve([0.6, 0.02], [0.85, 0.07], [1.14, 0.17]),
          at(1.15, 0.185),
          curve([1.13, 0.19], [0.8, 0.1], [0.58, 0.06]),
          at(0.5, 0.075),
          at(0, 0.075),
        ),
      ),
      glaze,
    ),
    mesh(
      lathe(profile(at(0.985, 0.147), at(1.06, 0.171), at(1.06, 0.173), at(0.985, 0.149))),
      blue,
    ),
    mesh(
      lathe(
        profile(
          at(0, 0.09),
          at(0.36, 0.09),
          at(0.38, 0.13),
          curve([0.4, 0.15], [0.56, 0.3], [0.63, 0.52], [0.66, 0.74]),
          at(0.655, 0.755),
          at(0.635, 0.75),
          curve([0.6, 0.52], [0.53, 0.32], [0.38, 0.19]),
          at(0, 0.18),
        ),
      ),
      glaze,
    ),
    mesh(lathe(profile(at(0.642, 0.6), at(0.654, 0.67), at(0.656, 0.67), at(0.644, 0.6))), blue),
    mesh(
      new THREE.CircleGeometry(0.625, 64).rotateX(-Math.PI / 2),
      matte({ color: '#1c0b05', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }),
      0,
      0.62,
      0,
    ),
    mesh(
      new THREE.RingGeometry(0.57, 0.628, 64).rotateX(-Math.PI / 2),
      matte({ color: '#7a4218', roughness: 0.4 }),
      0,
      0.622,
      0,
    ),
  );
  const handle = mesh(
    new THREE.TorusGeometry(0.2, 0.05, 20, 48).scale(1, 1.05, 1.2),
    glaze,
    0.76,
    0.46,
    0,
  );
  const turn = new THREE.Group().add(handle);
  turn.rotation.y = -0.55;
  g.add(turn);
  const spoon = new THREE.Group().add(
    mesh(new THREE.SphereGeometry(0.13, 32, 20).scale(1.5, 0.28, 1), MATERIALS.brass, -0.42, 0, 0),
    mesh(
      new THREE.CapsuleGeometry(0.024, 0.95, 8, 16).rotateZ(Math.PI / 2),
      MATERIALS.brass,
      0.2,
      0.02,
      0,
    ),
  );
  spoon.position.set(0.05, 0.2, 0.86);
  spoon.rotation.set(0, 0.12, 0.03);
  g.add(spoon);
  return g;
}

/** One patterned cement tile (gạch bông), seen from above; it repeats in every direction. */
function tile() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const [teal, deep, cream, clay] = ['#2f5a55', '#1d3d3c', '#cbb98f', '#99543a'];
  g.fillStyle = teal;
  g.fillRect(0, 0, S, S);
  const star = (x, y, R, r, points, turn, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = turn + (i * Math.PI) / points;
      const k = i % 2 ? r : R;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    g.closePath();
    g.fill();
  };
  const petal = (x, y, a, from, to, wide, fill) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(from, 0);
    g.quadraticCurveTo((from + to) / 2, -wide, to, 0);
    g.quadraticCurveTo((from + to) / 2, wide, from, 0);
    g.fill();
    g.restore();
  };
  const h = S / 2;
  // A ring and eight petals in the middle, quarter flowers in the corners.
  g.fillStyle = deep;
  g.beginPath();
  g.arc(h, h, S * 0.37, 0, 7);
  g.fill();
  g.strokeStyle = cream;
  g.lineWidth = S * 0.018;
  g.beginPath();
  g.arc(h, h, S * 0.37, 0, 7);
  g.stroke();
  for (let i = 0; i < 8; i++)
    petal(
      h,
      h,
      (i * Math.PI) / 4,
      S * 0.07,
      S * 0.34,
      i % 2 ? S * 0.085 : S * 0.13,
      i % 2 ? clay : cream,
    );
  for (let i = 0; i < 4; i++) petal(h, h, (i * Math.PI) / 2, S * 0.13, S * 0.29, S * 0.055, teal);
  star(h, h, S * 0.1, S * 0.055, 8, 0, clay);
  g.fillStyle = cream;
  g.beginPath();
  g.arc(h, h, S * 0.03, 0, 7);
  g.fill();
  for (const [x, y] of [
    [0, 0],
    [S, 0],
    [0, S],
    [S, S],
  ]) {
    g.fillStyle = clay;
    g.beginPath();
    g.arc(x, y, S * 0.2, 0, 7);
    g.fill();
    g.strokeStyle = cream;
    g.lineWidth = S * 0.014;
    g.beginPath();
    g.arc(x, y, S * 0.2, 0, 7);
    g.stroke();
    for (let i = 0; i < 8; i++)
      petal(x, y, ((i + 0.5) * Math.PI) / 4, S * 0.02, S * 0.17, S * 0.05, cream);
    star(x, y, S * 0.07, S * 0.035, 8, 0, deep);
  }
  for (const [x, y, a] of [
    [h, 0, Math.PI / 2],
    [h, S, -Math.PI / 2],
    [0, h, 0],
    [S, h, Math.PI],
  ]) {
    for (const d of [-0.5, 0, 0.5]) petal(x, y, a + d, 0, S * 0.12, S * 0.03, d ? cream : clay);
  }
  // Worn cement: speckle, and the joint around the tile.
  const image = g.getImageData(0, 0, S, S);
  const r = rng(3);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = (r() - 0.5) * 22;
    for (let k = 0; k < 3; k++) image.data[i + k] += v;
  }
  g.putImageData(image, 0, 0);
  g.strokeStyle = 'rgb(18 24 22 / 0.75)';
  g.lineWidth = 5;
  g.strokeRect(0, 0, S, S);
  return c;
}

/** The Hub's art: a mate on the board, seen from the table's edge with real perspective. */
function splash(quality = 1) {
  detail = 0.7;
  const g = new THREE.Group().add(boardModel());
  const table = new THREE.CanvasTexture(tile());
  table.colorSpace = THREE.SRGBColorSpace;
  table.wrapS = table.wrapT = THREE.RepeatWrapping;
  table.anisotropy = 16;
  table.repeat.set(24, 24);
  const top = mesh(
    new THREE.PlaneGeometry(50, 50).rotateX(-Math.PI / 2),
    matte({ map: table, color: '#6d6d6d', roughness: 0.6 }),
    0,
    -0.36,
    0,
  );
  g.add(top);
  const rows = [
    'r.b..r..',
    'pp...ppp',
    '..n.....',
    '...N....',
    '........',
    '........',
    'PP.....P',
    '........',
  ];
  const put = (ch, x, z, turn = 0) => {
    const white = ch !== ch.toLowerCase();
    const p = assemble(ch.toLowerCase(), white ? 'white' : 'black');
    p.position.set(x, 0, z);
    p.rotation.y = turn;
    g.add(p);
  };
  rows.forEach((line, z) => {
    [...line].forEach((ch, x) => {
      if (ch !== '.') put(ch, x - 3.5, z - 3.5);
    });
  });
  put('Q', 0.5, 0.5);
  put('K', 2.5, -0.5);
  put('B', -1.5, -0.5);
  // Black's king lies where he fell, his cross toward us.
  const king = assemble('k', 'black');
  king.position.x = -0.365;
  const down = new THREE.Group().add(king);
  down.rotation.z = -(Math.PI / 2 + 0.115);
  down.position.x = 0.365;
  const lying = new THREE.Group().add(down);
  lying.position.set(-0.25, 0, 1.55);
  lying.rotation.y = -0.36;
  g.add(lying);
  const view = new THREE.PerspectiveCamera(20, 2560 / 1152, 1, 80);
  view.position.set(-2.9, 4.3, 9.8);
  view.lookAt(-1.35, 0.5, 0.2);
  return render(g, {
    w: 2560,
    h: 1152,
    foot: 0,
    px: 1,
    n: 120 * quality,
    radius: 7,
    map: 4096,
    view,
    sun: 3.5,
    sky: 0.7,
    spread: 0.16,
  });
}

window.PAINT = { splash, pieces, shadows, tumble, fall, board, cup, tile };
window.ready = true;
