// Cờ Vây's painter, run in headless Chromium by `co-vay-art.mjs`: models the kaya board, the slate and
// shell stones and their turned bowls in Three.js and renders each (`paint-studio.js`) as sprites seen
// from straight above, so that the board is square and the stones are round. The cells and the sheet
// layouts are mirrored by the client's `client/sprites.ts`; the lines and the table are drawn there.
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

setView({ rise: 0, depth: 1 });
/** Sprite cells, in steps between lines: `w` × `h`, the foot `foot` above the bottom; `px` per step. */
const CELL = {
  stone: { w: 1, h: 1, foot: 0.5, px: 160 },
  shadow: { w: 2, h: 2, foot: 1, px: 56 },
  bowl: { w: 6.8, h: 6.8, foot: 3.4, px: 72 },
  bowlShadow: { w: 10.4, h: 10.4, foot: 5.2, px: 18, radius: 6.5 },
};
const N = 200;
/** A stone: a lens of radius `R`, `TALL` high. */
const R = 0.478;
const TALL = 0.36;

// ---- Stones ---------------------------------------------------------------------------------

/** Clamshell: warm white with the fine, nearly straight lines of its growth, on a slant of its own. */
const shell = (seed) =>
  painted(512, 512, (g, S) => {
    const r = rng(seed * 131 + 7);
    g.fillStyle = '#f3efe6';
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.rotate([0.35, 1.25, 2.2, 2.85][seed]);
    for (let i = 0; i < 9; i++) r();
    const bow = 900 + r() * 900;
    for (let y = -S; y < S; y += 15 + r() * 9) {
      g.strokeStyle = '#b3a583';
      g.globalAlpha = 0.24 + r() * 0.26;
      g.lineWidth = 1.4 + r() * 2;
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

/** The window's soft gleam on a rendered stone, `k` strong, up and to the left of its middle. */
function gleam(c, row, k) {
  const g = c.getContext('2d');
  const { px } = CELL.stone;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.translate(c.width / 2 - 0.16 * px, c.height / 2 - 0.15 * px);
  g.rotate(-0.75);
  g.scale(0.25 * px, 0.15 * px);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  const tint = row ? '255 255 255' : '222 228 236';
  for (const [at, a] of [
    [0, row ? 0.9 : 0.42],
    [0.35, row ? 0.62 : 0.26],
    [0.7, row ? 0.2 : 0.08],
    [1, 0],
  ])
    f.addColorStop(at, `rgb(${tint} / ${a * k})`);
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
const BOARD = { margin: 0.94, tall: 1.05, w: 20, h: 20, foot: 10, px: 104 };
const KAYA = ['#d9a566', '#a36a34'];

/** The top: one plank, its straight grain fine and quiet. */
function boardTop(lined = false) {
  return painted(2048, 2048, (g, S) => {
    const r = rng(9);
    g.fillStyle = KAYA[0];
    g.fillRect(0, 0, S, S);
    // Broad drifts of tone, then the growth lines: close at the left, wider to the right.
    for (let i = 0; i < 16; i++) {
      const [x, w] = [r() * S, 160 + r() * 380];
      const f = g.createLinearGradient(x - w, 0, x + w, 0);
      const c = r() < 0.5 ? '182 122 66' : '236 192 134';
      f.addColorStop(0, `rgb(${c} / 0)`);
      f.addColorStop(0.5, `rgb(${c} / 0.13)`);
      f.addColorStop(1, `rgb(${c} / 0)`);
      g.fillStyle = f;
      g.fillRect(x - w, 0, w * 2, S);
    }
    g.strokeStyle = KAYA[1];
    for (let x = -30; x < S + 30; x += 9 + r() * (8 + (16 * Math.max(0, x)) / S)) {
      const [a, b] = [r() * 6, 2 + r() * 3];
      g.globalAlpha = 0.07 + r() * 0.13;
      g.lineWidth = 1 + r() * 2.4;
      g.beginPath();
      for (let y = -10; y <= S + 10; y += 20) {
        const u = y / S;
        const bend = Math.sin(u * 2.1 + x * 0.0012) * 16 + Math.sin(u * 6 + a) * b * 0.5;
        if (y < 0) g.moveTo(x + bend, y);
        else g.lineTo(x + bend, y);
      }
      g.stroke();
    }
    g.fillStyle = '#8a5a22';
    for (let i = 0; i < 4200; i++) {
      g.globalAlpha = 0.03 + r() * 0.07;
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
      g.lineWidth = Math.abs(k) === 9 ? 0.06 : 0.04;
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
  render(boardModel(), { ...BOARD, n: 120 * quality, radius: 15, map: 2048, sun: 2, sky: 1.15 });

// ---- Bowls ----------------------------------------------------------------------------------

const walnut = wood(33, '#4a2c1c', '#24130b', '#6d4730', { streaks: 90, pores: 700, wave: 14 });
const TURNED = matte({ map: walnut, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.28 });
const PLAIN = matte({ map: walnut, roughness: 0.55, clearcoat: 0.1, clearcoatRoughness: 0.4 });
const INNER = matte({ map: walnut, color: '#8d7a70', roughness: 0.65 });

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
      PLAIN,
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

// ---- Leaves and the Hub's art -----------------------------------------------------------------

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

/** The dark table the board stands on, under a window's light and the shadows of bamboo leaves: the
 * colours of the client's `table.ts`. */
const table = () =>
  painted(2048, 2048, (g, S) => {
    const r = rng(12);
    g.fillStyle = '#4b443c';
    g.fillRect(0, 0, S, S);
    g.filter = 'blur(7px)';
    g.fillStyle = 'rgb(12 10 8 / 0.42)';
    for (let i = 0; i < 26; i++) {
      const [x, y, a] = [r() * S, r() * S, 0.5 + r() * 0.5];
      for (let k = 0; k < 5; k++) {
        const [long, wide] = [120 + r() * 90, 12 + r() * 8];
        g.save();
        g.translate(x, y);
        g.rotate(a + (k - 2) * 0.42);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(long * 0.35, -wide, long, 0);
        g.quadraticCurveTo(long * 0.35, wide, 0, 0);
        g.fill();
        g.restore();
      }
    }
    g.filter = 'none';
  });

/** The Hub's art: a stone comes down in the middle of a fight, seen low over the board. */
function splash(quality = 1) {
  const g = new THREE.Group().add(boardModel(true));
  const half = 48;
  const ground = -BOARD.tall;
  g.add(
    mesh(
      new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2),
      matte({ map: table(), roughness: 0.9, specularIntensity: 0.12 }),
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
  g.add(full);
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
  leaves,
};
window.ready = true;
