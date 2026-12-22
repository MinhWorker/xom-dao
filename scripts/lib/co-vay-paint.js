// Cờ Vây's painter, run in headless Chromium by `co-vay-art.mjs`: models the kaya board, the slate and
// shell stones, their turned bowls and the garden's rocks in Three.js and renders each
// (`paint-studio.js`) as sprites of one parallel view. `VIEW`, the cells and the sheet layouts are
// mirrored by the client's `client/sprites.ts`; the lines and the gravel are drawn there.
import * as THREE from 'three';
import {
  at,
  curve,
  lathe,
  matte,
  mesh,
  painted,
  profile,
  render,
  ring,
  rng,
  setView,
  shadowSheet,
  sheet,
  wood,
} from './paint-studio.js';

/** The parallel view: one unit is one step between lines. */
const VIEW = { rise: 0.475, depth: 0.88 };
setView(VIEW);
/** Sprite cells, in steps: `w` × `h`, the foot `foot` above the bottom; `px` per step. */
const CELL = {
  stone: { w: 1, h: 0.96, foot: 0.4, px: 144 },
  shadow: { w: 2, h: 1.8, foot: 0.9, px: 56 },
  bowl: { w: 6.8, h: 7.8, foot: 3, px: 60 },
  bowlShadow: { w: 10.4, h: 8.4, foot: 4.2, px: 18, radius: 6.5 },
  rock: { w: 5.4, h: 4.8, foot: 1.7, px: 100 },
};
const N = 200;
/** A stone: a lens of radius `R`, `TALL` high. */
const R = 0.478;
const TALL = 0.36;

// ---- Stones ---------------------------------------------------------------------------------

/** Clamshell: cream with the fine arcs of its growth, on a slant of its own. */
const shell = (seed) =>
  painted(512, 512, (g, S) => {
    const r = rng(seed * 131 + 7);
    g.fillStyle = '#f4f1e8';
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.rotate([0.35, 1.25, 2.2, 2.85][seed]);
    for (let i = 0; i < 9; i++) r();
    const bow = 500 + r() * 700;
    for (let y = -S; y < S; y += 13 + r() * 12) {
      g.strokeStyle = r() < 0.7 ? '#a99a78' : '#fffefa';
      g.globalAlpha = 0.18 + r() * 0.3;
      g.lineWidth = 1.6 + r() * 3.4;
      g.beginPath();
      g.arc(0, y + bow, bow, -Math.PI * 0.85, -Math.PI * 0.15);
      g.stroke();
    }
    g.globalAlpha = 1;
  });

/** Slate: nearly black, with a dusting of paler grains. */
const slate = (seed) =>
  painted(256, 256, (g, S) => {
    const r = rng(seed * 57 + 3);
    g.fillStyle = '#0c0e11';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() < 0.5 ? '#2c3138' : '#050607';
      g.globalAlpha = 0.12 + r() * 0.3;
      g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
    }
    g.globalAlpha = 1;
  });

const SKIN = {
  black: [0, 1, 2, 3].map((i) =>
    matte({
      map: slate(i),
      roughness: 0.55,
      specularIntensity: 0.5,
      clearcoat: 0.22,
      clearcoatRoughness: 0.4,
    }),
  ),
  white: [0, 1, 2, 3].map((i) =>
    matte({ map: shell(i), roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
  ),
};

const lens = (() => {
  // Rounder at its rim than an ellipsoid, as ground stones are.
  const points = [];
  for (let i = 0; i <= 40; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / 40;
    const c = Math.cos(a);
    points.push(
      new THREE.Vector2(
        Math.max(0.0004, R * c ** 0.94),
        TALL / 2 + (TALL / 2) * Math.sign(a) * Math.abs(Math.sin(a)) ** 1.05,
      ),
    );
  }
  const g = lathe(points, 96);
  const [p, uv] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) * 0.98, 0.5 + p.getZ(i) * 0.98);
  return g;
})();
const stone = (colour, skin) => mesh(lens, SKIN[colour][skin % 4]);
const colourOf = (row) => (row ? 'white' : 'black');

/** The window's gleam on a rendered stone, `k` strong, up and to the left of its middle. */
function gleam(c, row, k) {
  const g = c.getContext('2d');
  const { px, foot, h } = CELL.stone;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.translate(c.width / 2 - 0.15 * px, (h - foot - 0.085 - 0.17) * px);
  g.rotate(-0.42);
  g.scale(0.2 * px, 0.105 * px);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  const tint = row ? '255 255 255' : '226 236 250';
  f.addColorStop(0, `rgb(${tint} / ${(row ? 1 : 0.78) * k})`);
  f.addColorStop(0.45, `rgb(${tint} / ${(row ? 0.75 : 0.42) * k})`);
  f.addColorStop(1, `rgb(${tint} / 0)`);
  g.fillStyle = f;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
  return c;
}

/** The stones at rest: four of each colour, Black above White. */
const stones = (quality) =>
  sheet(4, 2, CELL.stone, (col, row) =>
    gleam(
      render(new THREE.Group().add(stone(colourOf(row), col)), {
        ...CELL.stone,
        n: N * quality,
        radius: 0.7,
        map: 512,
      }),
      row,
      1,
    ),
  );

/** A stone turning over in the air: eight steps of half a turn, its middle where it is at rest. */
const tumble = (quality) =>
  sheet(8, 2, CELL.stone, (col, row) => {
    const s = stone(colourOf(row), 1);
    s.position.y = -TALL / 2;
    const turned = new THREE.Group().add(s);
    turned.position.y = TALL / 2;
    turned.rotation.set((col * Math.PI) / 8, 0, 0.34 * Math.sin((col * Math.PI) / 8));
    const c = render(new THREE.Group().add(turned), {
      ...CELL.stone,
      n: 90 * quality,
      radius: 0.8,
      map: 512,
    });
    return gleam(c, row, Math.cos((col * Math.PI) / 8) ** 2);
  });

const shadow = (quality) =>
  shadowSheet(1, CELL.shadow, N * quality, () => new THREE.Group().add(stone('black', 0)));

// ---- The board ------------------------------------------------------------------------------

/** 18 × 18 steps with `margin` of wood around the lines, `tall` steps thick. */
const BOARD = { margin: 0.98, tall: 1.05, w: 20.2, h: 18.4, foot: 9.4, px: 104 };
const KAYA = ['#dd9a58', '#9c5c26', '#f0c085'];

/** The top: one plank with a straight grain that wanders a little. */
function boardTop(lined = false) {
  return painted(2048, 2048, (g, S) => {
    const r = rng(9);
    g.fillStyle = KAYA[0];
    g.fillRect(0, 0, S, S);
    // Broad drifts of tone, then the growth lines: close at the left, wider to the right.
    for (let i = 0; i < 26; i++) {
      const [x, w] = [r() * S, 60 + r() * 260];
      const f = g.createLinearGradient(x - w, 0, x + w, 0);
      const c = r() < 0.5 ? '168 98 42' : '242 192 128';
      f.addColorStop(0, `rgb(${c} / 0)`);
      f.addColorStop(0.5, `rgb(${c} / 0.17)`);
      f.addColorStop(1, `rgb(${c} / 0)`);
      g.fillStyle = f;
      g.fillRect(x - w, 0, w * 2, S);
    }
    let x = -30;
    while (x < S + 30) {
      const dark = 0.12 + r() * 0.26;
      const w = 1 + r() * 3.2;
      const [a, b] = [r() * 6, 3 + r() * 5];
      for (const [dx, alpha, line] of [
        [0, dark, w],
        [w * 1.6, dark * 0.45, w * 2.6],
      ]) {
        g.strokeStyle = KAYA[1];
        g.globalAlpha = alpha;
        g.lineWidth = line;
        g.beginPath();
        for (let y = -10; y <= S + 10; y += 20) {
          const u = y / S;
          const bend = Math.sin(u * 2.4 + x * 0.0016) * 26 + Math.sin(u * 7 + a) * b * 0.5;
          if (y < 0) g.moveTo(x + dx + bend, y);
          else g.lineTo(x + dx + bend, y);
        }
        g.stroke();
      }
      x += 9 + r() * (10 + (22 * Math.max(0, x)) / S);
    }
    g.fillStyle = '#8a5a22';
    for (let i = 0; i < 5200; i++) {
      g.globalAlpha = 0.05 + r() * 0.13;
      g.fillRect(r() * S, r() * S, 1 + r(), 6 + r() * 26);
    }
    g.globalAlpha = 1;
    if (!lined) return;
    // The client draws these itself, crisp at its own size.
    const u = S / (2 * (9 + BOARD.margin));
    g.translate(S / 2, S / 2);
    g.scale(u, u);
    g.strokeStyle = g.fillStyle = '#2a1206';
    for (let k = -9; k <= 9; k++) {
      g.lineWidth = Math.abs(k) === 9 ? 0.075 : 0.045;
      g.beginPath();
      g.moveTo(-9, k);
      g.lineTo(9, k);
      g.moveTo(k, -9);
      g.lineTo(k, 9);
      g.stroke();
    }
    for (const x of [-6, 0, 6])
      for (const y of [-6, 0, 6]) {
        g.beginPath();
        g.arc(x, y, 0.12, 0, 7);
        g.fill();
      }
  });
}

function boardModel(lined = false) {
  const g = new THREE.Group();
  const half = 9 + BOARD.margin;
  const soft = 0.09;
  const s = new THREE.Shape();
  const [a, c] = [half - soft, 0.07];
  s.moveTo(-a + c, -a);
  s.lineTo(a - c, -a);
  s.quadraticCurveTo(a, -a, a, -a + c);
  s.lineTo(a, a - c);
  s.quadraticCurveTo(a, a, a - c, a);
  s.lineTo(-a + c, a);
  s.quadraticCurveTo(-a, a, -a, a - c);
  s.lineTo(-a, -a + c);
  s.quadraticCurveTo(-a, -a, -a + c, -a);
  const slab = new THREE.ExtrudeGeometry(s, {
    depth: BOARD.tall - soft * 2,
    bevelSize: soft,
    bevelThickness: soft,
    bevelSegments: 6,
    curveSegments: 6,
  });
  slab.rotateX(-Math.PI / 2).translate(0, -BOARD.tall + soft, 0);
  const [p, n, uv] = [slab.attributes.position, slab.attributes.normal, slab.attributes.uv];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (Math.abs(n.getY(i)) > 0.4) uv.setXY(i, 0.5 + x / (half * 2), 0.5 - z / (half * 2));
    // The near face carries the top's lines down its height.
    else uv.setXY(i, 0.5 + x / (half * 2), 0.03 + (y - soft) * 0.02);
  }
  const map = boardTop(lined);
  g.add(
    mesh(
      slab,
      matte({
        map,
        roughness: 0.55,
        specularIntensity: 0.25,
        clearcoat: 0.08,
        clearcoatRoughness: 0.4,
      }),
    ),
  );
  return g;
}

const board = (quality) =>
  render(boardModel(), { ...BOARD, n: 120 * quality, radius: 14, map: 2048, sun: 2, sky: 1.15 });

// ---- Bowls ----------------------------------------------------------------------------------

const quince = wood(33, '#7a3a1a', '#38130a', '#b0683a', { streaks: 110, pores: 700, wave: 16 });
const TURNED = matte({ map: quince, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.14 });
const INNER = matte({ map: quince, color: '#8d7a70', roughness: 0.6 });

/** A bowl full of stones. */
function bowl(colour) {
  const g = new THREE.Group();
  g.add(
    mesh(
      lathe(
        profile(
          at(0, 0),
          at(1.75, 0),
          ring(1.75, 0, 0.18, 0.06),
          curve([1.8, 0.2], [2.6, 0.62], [3.06, 1.5], [2.96, 2.4], [2.5, 3.02], [2.42, 3.1]),
          ring(2.36, 3.08, 0.14, 0.08),
        ),
      ),
      TURNED,
    ),
    mesh(
      lathe(
        profile(
          at(2.36, 3.22),
          at(2.26, 3.2),
          curve([2.24, 3.1], [2.5, 2.5], [2.4, 1.6]),
          at(0, 1.6),
        ),
      ),
      INNER,
    ),
  );
  const r = rng(colour === 'black' ? 21 : 34);
  const placed = [];
  for (let tries = 0; tries < 4000 && placed.length < 70; tries++) {
    const [a, d] = [r() * Math.PI * 2, Math.sqrt(r()) * 1.86];
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
    const near = placed.filter((q) => Math.hypot(q.x - x, q.z - z) < 0.86).length;
    if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < 0.46) || near > 3) continue;
    const y = 2.72 - d * d * 0.09 + near * 0.12;
    placed.push({ x, z });
    const s = stone(colour, placed.length);
    s.position.set(x, y, z);
    s.rotation.set((r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.7);
    g.add(s);
  }
  // Under them, so that no wood shows between.
  g.add(mesh(new THREE.CircleGeometry(2.3, 48).rotateX(-Math.PI / 2), SKIN[colour][0], 0, 2.5, 0));
  return g;
}

/** A bowl's lid lying upside down, for the stones its player takes. */
function lid() {
  return new THREE.Group().add(
    mesh(
      lathe(
        profile(
          at(0, 0),
          at(0.9, 0),
          curve([0.95, 0.02], [1.9, 0.16], [2.6, 0.5], [2.74, 0.84]),
          ring(2.66, 0.84, 0.12, 0.09),
          curve([2.6, 0.9], [2.42, 0.62], [1.9, 0.42], [1, 0.36]),
          at(0, 0.36),
        ),
      ),
      TURNED,
    ),
  );
}

/** Black's bowl, White's bowl and the empty lid. */
const bowls = (quality) =>
  sheet(3, 1, CELL.bowl, (col) =>
    render(col < 2 ? bowl(colourOf(col)) : lid(), {
      ...CELL.bowl,
      n: N * quality,
      radius: 4.4,
      map: 1024,
    }),
  );
const bowlShadows = (quality) =>
  shadowSheet(2, CELL.bowlShadow, N * quality, (col) => (col ? lid() : bowl('black')));

// ---- The garden -----------------------------------------------------------------------------

/** Smooth noise over space, from a few turned waves. */
function lumps(seed) {
  const r = rng(seed);
  const waves = Array.from({ length: 14 }, (_, i) => {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    const f = 0.9 * 1.32 ** i;
    return { v: v.multiplyScalar(f), p: r() * 6, a: 0.8 / f };
  });
  return (x, y, z) =>
    waves.reduce((sum, { v, p, a }) => sum + a * Math.sin(v.x * x + v.y * y + v.z * z + p), 0);
}

/** A weathered rock with moss on its shoulders. */
function rock(seed, sx, sy, sz) {
  const noise = lumps(seed);
  const g = new THREE.IcosahedronGeometry(1, 48);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k =
      1 +
      0.26 * noise(v.x * 1.7, v.y * 1.7, v.z * 1.7) -
      0.06 * Math.abs(noise(v.x * 5, v.y * 3, v.z * 5));
    p.setXYZ(i, v.x * k * sx, Math.max(-0.05, v.y * k * sy), v.z * k * sz);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const colours = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const [moss, light, grey, dark] = ['#2b3b1c', '#4d5b28', '#6b7075', '#3b4045'].map(
    (x) => new THREE.Color(x),
  );
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const grain = noise(x * 9, y * 9, z * 9);
    const cover = n.getY(i) * 1.1 - 0.52 + 0.3 * noise(x * 2.6 + 4, y * 2, z * 2.6);
    c.copy(dark).lerp(grey, Math.min(1, Math.max(0, 0.6 + grain * 0.7)));
    const m = Math.min(1, Math.max(0, cover * 4));
    c.lerp(moss.clone().lerp(light, Math.min(1, Math.max(0, 0.35 + grain * 0.9))), m);
    colours.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return mesh(g, matte({ vertexColors: true, roughness: 0.95, specularIntensity: 0.15 }));
}

/** Three rocks standing in their moss. */
function rocksModel() {
  const g = new THREE.Group();
  const place = (m, x, z, turn) => {
    m.position.set(x, 0, z);
    m.rotation.y = turn;
    g.add(m);
  };
  place(rock(5, 1.15, 2.5, 0.95), -0.35, -0.35, 0.4);
  place(rock(12, 0.85, 1.15, 0.75), 1.1, 0.25, 1.2);
  place(rock(23, 0.62, 0.5, 0.55), -1.25, 0.75, 0);
  // The bed of moss: low cushions.
  const r = rng(8);
  const green = ['#2d3d1b', '#384b20', '#455826', '#243216'].map((color) =>
    matte({ color, roughness: 1, specularIntensity: 0.05 }),
  );
  const ball = new THREE.SphereGeometry(1, 20, 12);
  for (let i = 0; i < 1500; i++) {
    const [a, d] = [r() * Math.PI * 2, Math.sqrt(r())];
    const edge = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5);
    const m = mesh(
      ball,
      green[Math.floor(r() * 4)],
      Math.cos(a) * d * 2.1 * edge,
      0,
      Math.sin(a) * d * 1.35 * edge + 0.1,
    );
    const k = 0.055 + r() * 0.085;
    m.scale.set(k, k * (0.8 + (1 - d) * 1.4), k);
    g.add(m);
  }
  return g;
}

const rocks = (quality) =>
  render(rocksModel(), { ...CELL.rock, n: N * quality, radius: 3.4, map: 1024 });

/** Fallen maple leaves, three colours of autumn, seen from above. */
function leaves() {
  const S = 160;
  const c = document.createElement('canvas');
  c.width = S * 3;
  c.height = S;
  const g = c.getContext('2d');
  const TINT = [
    ['#e2512a', '#8f1c12'],
    ['#f0913a', '#b2421a'],
    ['#c22c26', '#6d0f16'],
  ];
  TINT.forEach(([light, dark], i) => {
    g.setTransform(S * 0.47, 0, 0, S * 0.47, S * (i + 0.5), S * 0.54);
    g.beginPath();
    // Seven lobes, the middle one longest, each a slim point between deep cuts.
    const lobes = [
      [-142, 0.48],
      [-98, 0.72],
      [-46, 0.9],
      [0, 1.02],
      [46, 0.9],
      [98, 0.72],
      [142, 0.48],
    ];
    const spot = (deg, r) => [
      Math.sin((deg * Math.PI) / 180) * r,
      -Math.cos((deg * Math.PI) / 180) * r,
    ];
    g.moveTo(0, 0.1);
    lobes.forEach(([deg, r], k) => {
      const next = lobes[k + 1];
      g.quadraticCurveTo(...spot(deg - 13, r * 0.55), ...spot(deg, r));
      const cut = next ? (deg + next[0]) / 2 : 180;
      g.quadraticCurveTo(...spot(deg + 13, r * 0.55), ...spot(cut, next ? 0.27 : 0.1));
    });
    g.closePath();
    const f = g.createRadialGradient(0, 0, 0.05, 0, -0.1, 1);
    f.addColorStop(0, light);
    f.addColorStop(1, dark);
    g.fillStyle = f;
    g.fill();
    g.strokeStyle = 'rgb(255 214 150 / 0.55)';
    g.lineWidth = 0.022;
    for (const [deg, r] of lobes) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(...spot(deg, r * 0.82));
      g.stroke();
    }
    g.strokeStyle = dark;
    g.lineWidth = 0.045;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(0.04, 0.4, 0.16, 0.7);
    g.stroke();
    g.resetTransform();
  });
  return c;
}

/** The gravel around the board for the Hub's art: rings, then straight furrows, as a bump map. */
function gravel(half, islands) {
  const S = 4096;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const image = g.createImageData(S, S);
  const r = rng(3);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const [wx, wz] = [((x + 0.5) / S - 0.5) * 2 * half, ((y + 0.5) / S - 0.5) * 2 * half];
      let d = 99;
      for (const [ix, iz, side, round] of islands)
        d = Math.min(
          d,
          Math.hypot(Math.max(0, Math.abs(wx - ix) - side), Math.max(0, Math.abs(wz - iz) - side)) -
            round,
        );
      const u = (d < 3.2 ? d : wz) / 0.8;
      const k = 2 * (u - Math.floor(u)) - 1;
      const v = 225 * Math.sqrt(1 - k ** 4) + r() * 30;
      image.data.set([v, v, v, 255], (y * S + x) * 4);
    }
  g.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 16;
  return t;
}

/** The Hub's art: a stone comes down in the middle of a fight, seen low over the board. */
function splash(quality = 1) {
  const g = new THREE.Group().add(boardModel(true));
  const half = 48;
  const ground = -BOARD.tall;
  g.add(
    mesh(
      new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2),
      matte({
        color: '#59616f',
        roughness: 0.95,
        specularIntensity: 0.1,
        bumpMap: gravel(half, [
          [0, 0, 9 + BOARD.margin, 0],
          [13.6, -2.4, 0, 2.5],
          [4.5, -15.5, 0, 3.4],
        ]),
        bumpScale: 9,
      }),
      0,
      ground,
      0,
    ),
  );
  const rows = [
    '...................',
    '...................',
    '...................',
    '............o.x.o..',
    '........oo...x..x..',
    '....ox.o.ox..o.....',
    '....oxx..x..xo.....',
    '....ox.x.oox.......',
    '.x..x..xoox.o.x....',
    '.....xx..o.oox.....',
    '......x...ooxx...o.',
    '....xx.o.o...x.....',
    '.....x...o.x..o....',
    '.....xoo.....x.....',
    '.....xo.......x....',
    '..x.............o..',
    '..o............x...',
    '...................',
    '...................',
  ];
  rows.forEach((line, z) => {
    [...line].forEach((ch, x) => {
      if (ch === '.') return;
      const s = stone(ch === 'x' ? 'black' : 'white', x * 7 + z);
      s.position.set(x - 9, 0, z - 9);
      s.rotation.y = (x * 5 + z) % 6;
      g.add(s);
    });
  });
  const falling = stone('black', 0);
  falling.position.set(3, 1.7, 5);
  falling.rotation.set(0.35, 0, -0.3);
  g.add(falling);
  const full = bowl('white');
  full.position.set(13.6, ground, -2.4);
  const stones = rocksModel();
  stones.position.set(4.5, ground, -15.5);
  stones.scale.setScalar(1.7);
  g.add(full, stones);
  const camera = new THREE.PerspectiveCamera(22, 2560 / 1152, 1, 120);
  camera.position.set(-9, 14, 29);
  camera.lookAt(-0.6, 0, -2.2);
  return render(g, {
    w: 2560,
    h: 1152,
    foot: 0,
    px: 1,
    n: 120 * quality,
    radius: 15,
    map: 4096,
    camera,
    sun: 2.9,
    sky: 0.75,
    spread: 0.16,
  });
}

window.PAINT = {
  splash,
  stones,
  tumble,
  shadow,
  board,
  bowls,
  'bowl-shadows': bowlShadows,
  rocks,
  leaves,
};
window.ready = true;
