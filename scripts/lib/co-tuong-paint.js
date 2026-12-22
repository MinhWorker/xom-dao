// Cờ Tướng's painter, run in headless Chromium by `co-tuong-art.mjs`: models the turned pieces with their
// carved names, the inlaid board and the tea on the mat in Three.js and renders each
// (`paint-studio.js`) as sprites of one parallel view. `VIEW`, `CELL` and the sheet layouts are mirrored
// by the client's `client/sprites.ts`.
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
  rng,
  setView,
  shadowSheet,
  sheet,
  wood,
} from './paint-studio.js';
import { GLYPHS } from './scripts/lib/co-tuong-glyphs.js';

/** The parallel view: one unit is one step between lines. */
const VIEW = { rise: 0.51, depth: 0.86 };
setView(VIEW);
const KINDS = 'kabnrcp';
/** Sprite cells, in steps: `w` × `h`, the piece's foot `foot` above the bottom; `px` per step. */
const CELL = {
  piece: { w: 1, h: 1.08, foot: 0.45, px: 192 },
  face: { w: 0.9, h: 0.9, foot: 0.45, px: 144 },
  shadow: { w: 1.7, h: 1.5, foot: 0.75, px: 64 },
};
const N = 200;
const R = 0.44;
const TALL = 0.3;
/** The flat of the face. */
const FACE = 0.392;

const HAN = { red: '帥仕相傌俥炮兵', black: '將士象馬車砲卒' };
const VIET = ['Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'];
const FONTS = '/games/co-tuong/client/fonts/be-vietnam-pro';
await Promise.all(
  ['latin', 'vietnamese'].map(async (set) => {
    const font = new FontFace(`Viet ${set}`, `url(${FONTS}-${set}-900-normal.woff2)`);
    document.fonts.add(await font.load());
  }),
);
const FONT = '"Viet vietnamese", "Viet latin"';

function canvasOf(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
}

// ---- Pieces ---------------------------------------------------------------------------------

const boxwood = wood(11, '#efc68a', '#b87f42', '#fbe0b0', { streaks: 70, pores: 260 });
const BODY = {
  red: matte({ color: '#a81a10', roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.16 }),
  black: matte({ color: '#1d1a1c', roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.16 }),
};
const INK = { red: '#9c0a04', black: '#050304' };

/** What is carved into a face: a ring and the piece's name, white on black. */
function carving(kind, colour, words) {
  return canvasOf(768, 768, (g, S) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    const u = S / 2 / FACE;
    g.scale(u, u);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = 0.02;
    g.beginPath();
    g.arc(0, 0, 0.352, 0, 7);
    g.stroke();
    if (words === 'han') {
      const path = new Path2D(GLYPHS[HAN[colour][kind]]);
      const size = 0.565;
      g.save();
      g.scale(size / 100, size / 100);
      g.translate(-50, -50);
      g.fill(path);
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.stroke(path);
      g.restore();
      return;
    }
    // Narrow letters stand taller, so a long name is still easy to read.
    const word = VIET[kind];
    g.font = `900 100px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const wide = g.measureText(word).width;
    const x = Math.min(0.63 / wide, 0.0036);
    const y = Math.min(x * 1.62, 0.0036);
    g.scale(x, y);
    g.fillText(word, 0, 100 * (kind === 0 || kind === 2 ? 0.31 : 0.33));
  });
}

/** The face's material: the carving painted in and cut into the wood. */
function faceMaterial(kind, colour, words) {
  const cut = carving(kind, colour, words);
  const S = cut.width;
  const soft = canvasOf(S, S, (g) => {
    g.filter = 'blur(5px)';
    g.drawImage(cut, 0, 0);
  });
  const depth = soft.getContext('2d').getImageData(0, 0, S, S).data;
  const crisp = cut.getContext('2d').getImageData(0, 0, S, S).data;
  const h = (x, y) =>
    -depth[(Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))) * 4] / 255;
  const normal = canvasOf(S, S, (g) => {
    const image = g.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const k = 9;
        const [dx, dy] = [(h(x + 1, y) - h(x - 1, y)) * k, (h(x, y + 1) - h(x, y - 1)) * k];
        const l = Math.hypot(dx, dy, 1);
        image.data.set(
          [127.5 - (127.5 * dx) / l, 127.5 + (127.5 * dy) / l, 127.5 + 127.5 / l, 255],
          (y * S + x) * 4,
        );
      }
    g.putImageData(image, 0, 0);
  });
  const ink = new THREE.Color(INK[colour]).convertLinearToSRGB();
  const map = painted(S, S, (g) => {
    g.drawImage(boxwood.image, kind * 31, 0, 300, 300, 0, 0, S, S);
    const image = g.getImageData(0, 0, S, S);
    const p = image.data;
    for (let i = 0; i < p.length; i += 4) {
      const c = crisp[i] / 255;
      // The wood darkens a little at the lip of a cut.
      const lip = 1 - 0.34 * Math.min(1, (depth[i] / 255) * 2) * (1 - c);
      p[i] = p[i] * lip * (1 - c) + ink.r * 255 * c;
      p[i + 1] = p[i + 1] * lip * (1 - c) + ink.g * 255 * c;
      p[i + 2] = p[i + 2] * lip * (1 - c) + ink.b * 255 * c;
    }
    g.putImageData(image, 0, 0);
  });
  const bumps = new THREE.CanvasTexture(normal);
  bumps.anisotropy = 8;
  return matte({
    map,
    normalMap: bumps,
    roughness: 0.5,
    specularIntensity: 0.3,
    clearcoat: 0.22,
    clearcoatRoughness: 0.2,
  });
}

/** A turned disc: a lacquered barrel with a wooden top. `kind` below 0 is a blank one. */
function piece(kind, colour, words) {
  const g = new THREE.Group();
  const arc = (r, y, k, from, to) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = from + ((to - from) * i) / 8;
      return [r + Math.cos(a) * k, y + Math.sin(a) * k];
    });
  g.add(
    mesh(
      lathe(
        profile(
          at(0, 0),
          at(R - 0.06, 0),
          curve([R - 0.05, 0.004], [R - 0.012, 0.06], [R, 0.14], [R - 0.006, 0.205]),
        ),
      ),
      BODY[colour],
    ),
    mesh(
      lathe(
        profile(
          at(R - 0.006, 0.205),
          at(R - 0.012, 0.21),
          arc(FACE - 0.004, TALL - 0.036, 0.036, -0.2, Math.PI / 2),
          at(FACE - 0.03, TALL),
        ),
      ),
      matte({ map: boxwood, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.18 }),
    ),
  );
  const flat = kind < 0 ? BLANK : faceMaterial(kind, colour, words);
  g.add(mesh(new THREE.CircleGeometry(FACE - 0.002, 96).rotateX(-Math.PI / 2), flat, 0, TALL, 0));
  return g;
}
/** The underside: plain wood with the rings the lathe left. */
const BLANK = matte({
  map: painted(512, 512, (g, S) => {
    g.drawImage(boxwood.image, 0, 0, S, S);
    g.fillStyle = 'rgb(120 66 24 / 0.34)';
    g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgb(84 42 12 / 0.6)';
    for (const [r, k] of [
      [0.86, 7],
      [0.55, 4],
      [0.27, 4],
    ]) {
      g.lineWidth = k;
      g.beginPath();
      g.arc(S / 2, S / 2, (r * S) / 2, 0, 7);
      g.stroke();
    }
  }),
  roughness: 0.6,
});

/** The pieces at rest: a column per kind, Red above Black. */
const pieces = (words) => (quality) =>
  sheet(7, 2, CELL.piece, (col, row) =>
    render(piece(col, row ? 'black' : 'red', words), {
      ...CELL.piece,
      n: N * quality,
      radius: 0.7,
      map: 512,
    }),
  );

/** The faces seen straight from above, for a piece turning in the air, laid out like `pieces` with the
 * blank underside in an eighth column. */
const faces = (words) => (quality) =>
  sheet(8, 2, CELL.face, (col, row) => {
    const { w, h } = CELL.face;
    const camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 60);
    camera.position.set(0, 20, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    return render(piece(col < 7 ? col : -1, row ? 'black' : 'red', words), {
      ...CELL.face,
      camera,
      n: 80 * quality,
      radius: 0.7,
      map: 512,
    });
  });

const shadow = (quality) => shadowSheet(1, CELL.shadow, N * quality, () => piece(-1, 'red', 'han'));

// ---- The board ------------------------------------------------------------------------------

/** 8 × 9 steps in rosewood, with `margin` of wood around the lines and a `frame`. */
const BOARD = { margin: 0.5, frame: 0.22, w: 9.6, h: 9.36, foot: 4.74, px: 200 };

/** Mother-of-pearl: pale, with drifts of rose, green and gold. */
function pearl(seed) {
  return canvasOf(512, 512, (g, S) => {
    const r = rng(seed);
    g.fillStyle = '#efe9d8';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      const [x, y, k] = [r() * S, r() * S, 14 + r() * 46];
      const f = g.createRadialGradient(x, y, 0, x, y, k);
      const c = ['255 190 205', '170 235 215', '255 226 160', '190 215 255', '255 255 255'][i % 5];
      f.addColorStop(0, `rgb(${c} / 0.5)`);
      f.addColorStop(1, `rgb(${c} / 0)`);
      g.fillStyle = f;
      g.fillRect(x - k, y - k, k * 2, k * 2);
    }
  });
}

function boardTop() {
  const px = 220;
  const m = BOARD.margin;
  const [W, H] = [(8 + 2 * m) * px, (9 + 2 * m) * px];
  return painted(W, H, (g) => {
    const plank = (seed, base, dark, light) =>
      wood(seed, base, dark, light, { streaks: 130, pores: 1100, wave: 13 }).image;
    // Five long planks of rosewood.
    const n = 5;
    for (let i = 0; i < n; i++) {
      const image = plank(50 + i, '#47200f', '#1c0905', '#6d3a1c');
      g.drawImage(image, 0, 0, 380, 512, (i * W) / n, 0, W / n + 1, H);
      g.fillStyle = `rgb(${i % 2 ? '255 170 90' : '20 4 0'} / 0.06)`;
      g.fillRect((i * W) / n, 0, W / n, H);
    }
    g.translate(m * px, m * px);
    g.scale(px, px);
    const shell = g.createPattern(pearl(5), 'repeat');
    shell.setTransform(new DOMMatrix().scale(1 / 170));
    /** Strokes or fills `path` as an inlay: a dark seat, then the pearl. */
    const inlay = (draw, line, alpha = 0.72) => {
      g.lineJoin = 'round';
      g.lineCap = 'butt';
      g.strokeStyle = 'rgb(18 4 1 / 0.7)';
      g.lineWidth = line + 0.026;
      g.globalAlpha = 1;
      g.beginPath();
      draw();
      g.stroke();
      g.strokeStyle = shell;
      g.lineWidth = line;
      g.globalAlpha = alpha;
      g.stroke();
      g.globalAlpha = 1;
    };

    // The palaces: panels of a lighter, figured wood.
    const burl = plank(71, '#7d4a22', '#40200c', '#a87440');
    for (const top of [0, 7]) {
      g.save();
      g.globalAlpha = 0.75;
      g.drawImage(burl, 0, 0, 512, 512, 3, top, 2, 2);
      g.restore();
    }

    // The river: a strip of dark lacquer with waves in thin gold.
    g.fillStyle = '#0a2225';
    g.fillRect(0, 4, 8, 1);
    const deep = g.createLinearGradient(0, 4, 0, 5);
    deep.addColorStop(0, 'rgb(0 6 8 / 0.65)');
    deep.addColorStop(0.3, 'rgb(40 120 116 / 0.28)');
    deep.addColorStop(0.7, 'rgb(40 120 116 / 0.28)');
    deep.addColorStop(1, 'rgb(0 6 8 / 0.65)');
    g.fillStyle = deep;
    g.fillRect(0, 4, 8, 1);
    g.save();
    g.beginPath();
    g.rect(0, 4, 8, 1);
    g.clip();
    // Scales of water: each crest hides the one behind it.
    const q = 0.25;
    for (let row = 0; row < 11; row++)
      for (let i = -1; i <= 8 / q + 1; i++) {
        const x = (i + (row % 2) / 2) * q;
        const y = 4.02 + row * 0.108;
        for (const k of [1, 0.66, 0.33]) {
          g.beginPath();
          g.arc(x, y, (q / 2) * k, 0, 7);
          if (k === 1) {
            g.fillStyle = '#0b2a2e';
            g.fill();
          }
          g.lineWidth = 0.009;
          g.strokeStyle = `rgb(214 178 96 / ${0.26 + 0.12 * k})`;
          g.stroke();
        }
      }
    g.restore();

    inlay(() => {
      for (let r = 1; r < 9; r++) {
        g.moveTo(0, r);
        g.lineTo(8, r);
      }
      for (let c = 1; c < 8; c++) {
        g.moveTo(c, 0);
        g.lineTo(c, 4);
        g.moveTo(c, 5);
        g.lineTo(c, 9);
      }
      for (const top of [0, 7]) {
        g.moveTo(3, top);
        g.lineTo(5, top + 2);
        g.moveTo(5, top);
        g.lineTo(3, top + 2);
      }
    }, 0.02);
    inlay(() => g.rect(0, 0, 8, 9), 0.034);
    inlay(() => g.rect(-0.09, -0.09, 8.18, 9.18), 0.016, 0.6);
    // Where cannons and soldiers start.
    const mark = (c, r) => {
      for (const dx of [-1, 1]) {
        if ((dx < 0 && c === 0) || (dx > 0 && c === 8)) continue;
        for (const dy of [-1, 1]) {
          g.moveTo(c + dx * 0.25, r + dy * 0.08);
          g.lineTo(c + dx * 0.08, r + dy * 0.08);
          g.lineTo(c + dx * 0.08, r + dy * 0.25);
        }
      }
    };
    inlay(() => {
      for (const r of [2, 7]) for (const c of [1, 7]) mark(c, r);
      for (const r of [3, 6]) for (const c of [0, 2, 4, 6, 8]) mark(c, r);
    }, 0.02);
  });
}

function boardModel() {
  const g = new THREE.Group();
  const [x, z] = [4 + BOARD.margin, 4.5 + BOARD.margin];
  const top = mesh(
    new THREE.PlaneGeometry(x * 2, z * 2).rotateX(-Math.PI / 2),
    matte({
      map: boardTop(),
      roughness: 0.5,
      specularIntensity: 0.4,
      clearcoat: 0.22,
      clearcoatRoughness: 0.3,
    }),
  );
  g.add(top);
  const rim = wood(41, '#3a1308', '#130301', '#692a12', { streaks: 90, pores: 700, wave: 5 });
  const f = BOARD.frame;
  const shell = new THREE.CanvasTexture(pearl(8));
  shell.colorSpace = THREE.SRGBColorSpace;
  const inlaid = matte({ map: shell, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 });
  for (let i = 0; i < 4; i++) {
    const [near, along] = i % 2 ? [z, x] : [x, z];
    // A mitred moulding, rounded outside.
    const s = new THREE.Shape();
    s.moveTo(0, -0.36);
    s.lineTo(0, 0.01);
    s.quadraticCurveTo(0.01, 0.05, 0.045, 0.055);
    s.lineTo(f - 0.05, 0.055);
    s.quadraticCurveTo(f, 0.05, f, -0.01);
    s.lineTo(f, -0.36);
    const e = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false, curveSegments: 10 });
    const p = e.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const out = p.getX(k);
      p.setZ(k, (p.getZ(k) > 1 ? 1 : -1) * (along + out));
      p.setX(k, near + out);
    }
    e.computeVertexNormals();
    const uv = e.attributes.uv;
    for (let k = 0; k < uv.count; k++)
      uv.setXY(k, p.getX(k) * 0.9 + p.getY(k) * 0.9, p.getZ(k) * 0.16 + i * 0.3);
    const side = new THREE.Group().add(
      mesh(e, matte({ map: rim, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.2 })),
    );
    // A row of pearl lozenges along the frame.
    const count = Math.round(along * 2.6);
    const lozenge = new THREE.CylinderGeometry(0.044, 0.044, 0.012, 4).scale(1, 1, 2.1);
    for (let k = 0; k <= count; k++) {
      const spot = -along - f / 2 + ((along * 2 + f) * k) / count;
      const small = k % 2;
      const m = mesh(lozenge, inlaid, near + f / 2, 0.052, spot);
      if (small) m.scale.set(0.5, 1, 0.3);
      else if (k === 0 || k === count) m.scale.set(1.2, 1, 0.57);
      side.add(m);
    }
    side.rotation.y = (i * Math.PI) / 2;
    g.add(side);
  }
  return g;
}

const board = (quality) => render(boardModel(), { ...BOARD, n: N * quality, radius: 7, map: 2048 });

/** The river's names in pearl, alone: 楚河 漢界 above, Sở Hà and Hán Giới below, each 2.4 × 0.8. */
function river() {
  const px = 150;
  const [w, h] = [2.4 * px, 0.8 * px];
  return canvasOf(w * 2, h * 2, (g) => {
    const shell = g.createPattern(pearl(6), 'repeat');
    const cut = (draw) => {
      g.lineJoin = 'round';
      g.fillStyle = g.strokeStyle = 'rgb(2 12 14 / 0.9)';
      draw(true);
      g.fillStyle = shell;
      draw(false);
    };
    ['楚河', '漢界'].forEach((pair, i) => {
      [...pair].forEach((ch, k) => {
        const size = 0.66 * px;
        g.setTransform(
          size / 100,
          0,
          0,
          size / 100,
          i * w + w / 2 + (k - 0.5) * px * 1.05 - size / 2,
          h / 2 - size / 2,
        );
        const path = new Path2D(GLYPHS[ch]);
        cut((seat) => {
          g.lineWidth = 7;
          if (seat) g.stroke(path);
          g.fill(path);
        });
        g.resetTransform();
      });
    });
    g.font = `900 ${0.44 * px}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['Sở Hà', 'Hán Giới'].forEach((name, i) => {
      cut((seat) => {
        g.lineWidth = 0.05 * px;
        const spot = [name, i * w + w / 2, h * 1.53];
        if (seat) g.strokeText(...spot);
        g.fillText(...spot);
      });
    });
  });
}

// ---- The mat and the tea --------------------------------------------------------------------

/** A sedge mat (chiếu cói) seen from above, which repeats in every direction: reeds woven over jute, some
 * dyed crimson and green into lozenges and flowers. */
function mat() {
  const [S, reed, warp] = [768, 4, 16];
  const [cols, rows] = [S / warp, S / reed];
  const r = rng(21);
  const tint = Array.from({ length: rows }, () => (r() - 0.5) * 26);
  const colour = (i, j) => {
    // In a lattice of lozenges, a flower in the middle of each.
    const u = i / cols;
    const v = j / rows;
    const d = Math.abs(u - 0.5) + Math.abs(v - 0.5);
    if (Math.abs(d - 0.5) < 0.021) return 'red';
    if (Math.abs(d - 0.44) < 0.011) return 'green';
    for (const [cx, cy] of [
      [0.5, 0.5],
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const [x, y] = [u - cx, v - cy];
      const far = Math.hypot(x, y);
      const petal = 0.125 + 0.05 * Math.cos(Math.atan2(y, x) * 8);
      if (far < 0.03) return 'green';
      if (far > 0.045 && far < petal) return 'red';
    }
    return 'straw';
  };
  const DYE = { straw: [206, 172, 108], red: [150, 42, 30], green: [66, 96, 62] };
  return canvasOf(S, S, (g) => {
    const image = g.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const [i, j] = [Math.floor(x / warp), Math.floor(y / reed)];
        const [r0, g0, b0] = DYE[colour(i, j)];
        // Each reed goes over one thread and under the next.
        const over = Math.sin(((x / warp + (j % 2)) % 2) * Math.PI);
        const round = Math.sin((((y % reed) + 0.5) / reed) * Math.PI);
        const k = (0.62 + 0.3 * round) * (0.86 + 0.2 * over) * (0.96 + r() * 0.08);
        const t = tint[j] * k;
        image.data.set([r0 * k + t, g0 * k + t * 0.9, b0 * k + t * 0.6, 255], (y * S + x) * 4);
      }
    g.putImageData(image, 0, 0);
  });
}

/** A teapot and a cup of green tea on a round tray. */
const TEA = { w: 3.8, h: 3.7, foot: 1.6, px: 130 };
const tea = (quality) => render(teaModel(), { ...TEA, n: N * quality, radius: 2.4 });

function teaModel() {
  const glaze = (map) =>
    matte({
      color: map ? '#fff' : '#ece6d6',
      map,
      roughness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      side: THREE.DoubleSide,
    });
  /** Blue brushwork around a pot: bands and a scrolling vine. */
  const brush = (turns) =>
    painted(1024, 256, (g, w, h) => {
      g.fillStyle = '#ece6d6';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = g.fillStyle = '#23488a';
      g.lineCap = 'round';
      for (const [y, k] of [
        [18, 7],
        [30, 3],
        [h - 18, 9],
        [h - 34, 3],
      ]) {
        g.lineWidth = k;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      const step = w / turns;
      for (let i = 0; i < turns; i++) {
        const x = (i + 0.5) * step;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          g.beginPath();
          g.ellipse(x + Math.cos(a) * 24, 128 + Math.sin(a) * 24, 20, 11, a, 0, 7);
          g.fill();
        }
        g.lineWidth = 6;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(x + s * 50, 128);
          g.bezierCurveTo(x + s * 70, 70, x + s * step * 0.5, 80, x + s * step * 0.42, 128);
          g.bezierCurveTo(x + s * step * 0.4, 158, x + s * 70, 160, x + s * 76, 134);
          g.stroke();
          g.beginPath();
          g.ellipse(x + s * step * 0.36, 176, 20, 8, s * 0.5, 0, 7);
          g.fill();
        }
      }
    });
  const g = new THREE.Group();
  const brown = wood(61, '#54240f', '#210a03', '#86461f', { streaks: 80, pores: 500 });
  g.add(
    mesh(
      lathe(
        profile(
          at(0, 0),
          at(1.62, 0),
          curve([1.64, 0.01], [1.72, 0.1], [1.72, 0.2]),
          at(1.69, 0.215),
          at(1.64, 0.2),
          curve([1.62, 0.12], [1.58, 0.08], [1.5, 0.075]),
          at(0, 0.075),
        ),
      ),
      matte({ map: brown, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    ),
  );
  const pot = new THREE.Group();
  const body = lathe(
    profile(
      curve([0.36, 0.02], [0.62, 0.16], [0.74, 0.44], [0.66, 0.72], [0.4, 0.87], [0.33, 0.89]),
    ),
  );
  pot.add(
    mesh(lathe(profile(at(0, 0), at(0.4, 0), at(0.38, 0.05))), glaze()),
    mesh(body, glaze(brush(4))),
    mesh(
      lathe(
        profile(
          at(0.36, 0.885),
          curve([0.36, 0.9], [0.3, 0.95], [0.1, 0.99], [0.055, 1.0]),
          curve([0.05, 1.02], [0.095, 1.08], [0.07, 1.14], [0, 1.155]),
        ),
      ),
      glaze(),
    ),
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          [
            [0.6, 0.34, 0],
            [0.86, 0.46, 0],
            [0.98, 0.7, 0],
            [1.14, 0.86, 0],
          ].map((p) => new THREE.Vector3(...p)),
        ),
        40,
        0.085,
        24,
      ),
      glaze(),
    ),
    mesh(
      new THREE.TorusGeometry(0.3, 0.055, 20, 60, Math.PI * 1.25).rotateZ(Math.PI * 0.375),
      glaze(),
      -0.68,
      0.52,
      0,
    ),
  );
  pot.position.set(-0.3, 0.075, -0.45);
  pot.rotation.y = -0.5;
  g.add(pot);
  const cup = new THREE.Group().add(
    mesh(
      lathe(profile(curve([0.17, 0], [0.2, 0.05], [0.33, 0.2], [0.37, 0.42]), at(0.355, 0.425))),
      glaze(brush(3)),
    ),
    mesh(lathe(profile(at(0.355, 0.425), curve([0.34, 0.4], [0.3, 0.2], [0.1, 0.1]))), glaze()),
    mesh(
      new THREE.CircleGeometry(0.335, 48).rotateX(-Math.PI / 2),
      matte({ color: '#5d5a10', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }),
      0,
      0.34,
      0,
    ),
  );
  cup.position.set(0.72, 0.075, 0.68);
  g.add(cup);
  const second = cup.clone();
  second.position.set(-0.35, 0.075, 0.98);
  g.add(second);
  return g;
}

/** The Hub's art: a cannon's mate, seen from the mat's edge with real perspective. */
function splash(quality = 1) {
  const g = new THREE.Group().add(boardModel());
  const woven = new THREE.CanvasTexture(mat());
  woven.colorSpace = THREE.SRGBColorSpace;
  woven.wrapS = woven.wrapT = THREE.RepeatWrapping;
  woven.anisotropy = 16;
  woven.repeat.set(17, 17);
  g.add(
    mesh(
      new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      matte({ map: woven, color: '#8a8078', roughness: 0.8 }),
      0,
      -0.37,
      0,
    ),
  );
  const rows = [
    '..bakab.r',
    '.........',
    '..n.c.n..',
    'p.p.....p',
    '....C.p..',
    '..P......',
    'P...P.P.P',
    '..N.C.N..',
    '....A....',
    'R.BAK.BR.',
  ];
  const put = (ch, x, y, z) => {
    const red = ch !== ch.toLowerCase();
    const p = piece(KINDS.indexOf(ch.toLowerCase()), red ? 'red' : 'black', 'han');
    p.position.set(x, y, z);
    g.add(p);
    return p;
  };
  rows.forEach((line, z) => {
    [...line].forEach((ch, x) => {
      if (ch !== '.') put(ch, x - 4, 0, z - 4.5);
    });
  });
  // A rook comes down on the board.
  put('R', 1, 1.15, 1.6).rotation.set(0.5, 0.1, -0.22);
  const river2 = new THREE.CanvasTexture(river());
  river2.colorSpace = THREE.SRGBColorSpace;
  river2.anisotropy = 16;
  for (const i of [0, 1]) {
    const words = river2.clone();
    words.repeat.set(0.5, 0.5);
    words.offset.set(i / 2, 0.5);
    g.add(
      mesh(
        new THREE.PlaneGeometry(2.4, 0.8).rotateX(-Math.PI / 2),
        matte({ map: words, transparent: true, roughness: 0.4 }),
        i ? 2 : -2,
        0.003,
        0,
      ),
    );
  }
  const pot = teaModel();
  pot.position.set(6.6, -0.36, -3.4);
  g.add(pot);
  const camera = new THREE.PerspectiveCamera(20, 2560 / 1152, 1, 80);
  camera.position.set(-3.4, 8.6, 13.4);
  camera.lookAt(-1.7, 0, 0.1);
  return render(g, {
    w: 2560,
    h: 1152,
    foot: 0,
    px: 1,
    n: 120 * quality,
    radius: 8,
    map: 4096,
    camera,
    sun: 3.3,
    sky: 0.7,
    spread: 0.16,
  });
}

window.PAINT = {
  splash,
  'pieces-han': pieces('han'),
  'pieces-viet': pieces('viet'),
  'faces-han': faces('han'),
  'faces-viet': faces('viet'),
  shadow,
  board,
  river,
  mat,
  tea,
};
window.ready = true;
