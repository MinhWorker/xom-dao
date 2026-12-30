import { CAMP, HZ, health, type Kind, kinds, type State } from '../server/game/PassGame.js';

const canvas = document.querySelector('canvas')!;
const c = canvas.getContext('2d')!;
const ink = '#232038',
  gold = '#ffd776';
export const colors = ['#94e991', '#9edfff', '#ffb854'];
function box(x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function disk(x: number, y: number, r: number, color: string) {
  for (let i = -r; i <= r; i++) {
    const d = Math.round(Math.sqrt(r * r - i * i));
    box(x - d, y + i, d * 2 + 1, 1, color);
  }
}
function tower(x: number, y: number) {
  box(x - 20, y - 27, 40, 30, ink);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++)
      box(x - 19 + j * 10, y - 26 + i * 5, 9, 4, (i + j) % 3 ? '#61536b' : '#776477');
  disk(x, y - 11, 9, ink);
  box(x - 9, y - 11, 19, 14, ink);
  for (let i = -6; i <= 6; i += 3) box(x + i, y - 11, 2, 13, '#723341');
  box(x - 17, y - 45, 34, 18, ink);
  for (let j = -14; j <= 14; j += 7) {
    box(x + j, y - 43, 3, 15, '#c64737');
    box(x + j, y - 35, 2, 6, gold);
  }
  for (let j = 0; j < 2; j++) {
    const base = y - 44 - j * 16;
    box(x - 10, base - 20, 20, 20, ink);
    box(x - 7, base - 17, 14, 7, '#b24235');
    for (let i = -28; i <= 28; i++) {
      const d = Math.abs(i),
        h = base - 12 + Math.floor(Math.sqrt(d) * 2.6) - (d > 24 ? d - 24 : 0);
      box(x + i, h, 1, 6, ink);
      box(x + i, h, 1, 3, d % 4 ? '#3b5664' : '#648589');
      box(x + i, h, 1, 1, '#ffaf55');
    }
    for (const a of [-21, 21]) {
      box(x + a, base + 3, 1, 10, ink);
      box(x + a - 2, base + 5, 5, 6, '#f64626');
      box(x + a - 1, base + 6, 3, 4, gold);
    }
  }
  box(x, y - 97, 2, 22, ink);
  box(x + 2, y - 96, 16, 9, '#e04336');
  box(x + 18, y - 94, 5, 9, '#ac3032');
  box(x + 6, y - 94, 5, 5, gold);
}
function scene(level: number) {
  const sky = c.createLinearGradient(0, 0, 0, 123);
  sky.addColorStop(0, ['#5196ab', '#74669e', '#ab5056'][level % 3]!);
  sky.addColorStop(0.65, '#ffa56c');
  sky.addColorStop(1, '#ffe295');
  c.fillStyle = sky;
  c.fillRect(0, 0, 480, 160);
  disk(328, 64, 31, '#ffca75');
  disk(328, 64, 26, '#fff5b4');
  for (let i = 0; i < 24; i++) {
    const x = (i * 83) % 480,
      y = 28 + ((i * 27) % 53);
    box(x, y, 17 + (i % 5) * 8, 2, '#ffe5af91');
    box(x + 6, y - 2, 11, 2, '#ffe5af91');
  }
  for (let n = 0; n < 3; n++) {
    for (let x = 0; x < 480; x++) {
      const y =
        80 +
        n * 20 +
        Math.sin(x / 35 + n) * 9 -
        Math.abs(Math.sin(x / 20 + level + n)) * (27 - n * 6) +
        Math.sin(x / 3) * 2;
      box(x, y, 1, 140, ['#bc6870', '#795374', '#403c60'][n]!);
      if (n === 2 && x % 5 === 0) {
        const h = 4 + ((x * 31) % 15);
        for (let j = 0; j < h; j++)
          box(x - Math.floor(j / 4), y - h + j, 1 + Math.floor(j / 4) * 2, 1, '#403c60');
      }
    }
  }
  box(0, 121, 480, 39, '#253844');
  box(0, 124, 480, 23, '#a95b46');
  box(0, 125, 480, 17, '#dc8a55');
  for (let i = 0; i < 180; i++)
    box((i * 73) % 480, 126 + ((i * 17) % 20), 1 + (i % 6), 1, i % 3 ? '#ad6048' : '#ffc16d');
  for (let i = 0; i < 130; i++) {
    const x = (i * 43) % 480;
    disk(x, 155 + (i % 7), 6 + (i % 6), '#17293a');
    box(x, 146 + (i % 5), 2, 4, '#407062');
  }
  for (const x of [141, 415, 465]) {
    box(x, 81, 2, 47, ink);
    box(x - 7, 84, 16, 2, ink);
    box(x - 5, 86, 12, 21, '#ab2939');
    box(x - 2, 92, 6, 6, gold);
  }
  tower(21, 128);
  tower(75, 135);
}
function soldier(x: number, y: number, k: Kind) {
  box(x - 6, y - 11, 12, 12, ink);
  box(x - 5, y - 10, 10, 6, colors[k]!);
  box(x - 3, y - 9, 7, 4, '#ffc37d');
  box(x + 2, y - 9, 1, 2, ink);
  box(x - 4, y - 4, 8, 4, colors[k]!);
  box(x - 2, y - 15, 4, 4, '#e64632');
  box(x - 7, y - 11, 14, 2, ink);
  box(x + 5, y - 6, 5 + k * 2, 2 + k, ink);
}
function monster(x: number, y: number, k: Kind, t: number) {
  const r = [7, 12, 6][k]!,
    skin = ['#88489c', '#af3336', '#379877'][k]!;
  const flap = Math.floor(Math.sin(t * 0.6) * 3);
  box(x - r, y - 1, r * 2, 2, '#783843');
  y -= r + (k === 0 ? 28 + flap : Math.abs(flap));
  for (const a of [-1, 1]) {
    if (k === 0)
      for (let j = 0; j < 11; j++)
        box(x + a * (r + j), y - 3 - j + flap, 2, 11 - Math.floor(j / 2), ink);
    box(x + a * (r - 2) - 1, y - r - 5, 3, 8, gold);
    box(x + a * 4 - 2, y + r - 1, 4, 3, ink);
  }
  disk(x, y, r, ink);
  disk(x, y - 1, r - 2, skin);
  box(x - r + 1, y - 3, r * 2 - 2, 5, ink);
  for (const a of [-1, 1]) box(x - 2 + a * 3, y - 2, 3, 2, '#fff391');
  if (k === 1) {
    box(x - 10, y - 8, 21, 4, '#677993');
    box(x - 8, y - 9, 16, 1, '#b6b5ba');
    box(x - 1, y - 11, 3, 10, gold);
  }
}
export const camp = 98;
export function site(count: number, i: number) {
  return count === 2 ? 248 + i * 135 : 210 + i * 103;
}
function oval(x: number, y: number, w: number, h: number, color: string) {
  for (let j = -h; j <= h; j++) {
    const d = Math.round(w * Math.sqrt(1 - (j * j) / (h * h)));
    box(x - d, y + j, 2 * d + 1, 1, color);
  }
}
function pine(x: number, y: number, h: number) {
  box(x - 2, y - h, 4, h, ink);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 12; i++) {
      const w = Math.floor(i * 0.7) + j;
      box(x - w, y - h - 8 + j * 7 + i, w * 2 + 1, 1, '#122e39');
      box(x - w, y - h - 8 + j * 7 + i, w, 1, i < 9 ? '#286052' : '#1e4647');
    }
}
function tent(x: number) {
  oval(x, 204, 45, 8, '#233941');
  box(x - 29, 181, 59, 24, ink);
  for (let i = -26; i < 28; i += 7) box(x + i, 183, 6, 19, i < 0 ? '#bb4933' : '#8d3031');
  for (let j = 0; j < 26; j++) {
    const w = 4 + Math.floor(j * 1.28);
    box(x - w - 2, 157 + j, w * 2 + 5, 1, ink);
    box(x - w, 157 + j, w * 2 + 1, 1, '#dc5633');
    box(x - w, 157 + j, Math.floor(w * 0.35) + 1, 1, '#ffb557');
    box(x + Math.floor(w * 0.45), 157 + j, Math.ceil(w * 0.55), 1, '#a43333');
    box(x - 4, 157 + j, 9, 1, '#f79741');
  }
  box(x - 34, 182, 69, 2, gold);
  for (let i = 0; i < 20; i++) {
    const w = 2 + Math.floor(i * 0.55);
    box(x - w, 185 + i, w * 2, 1, ink);
    box(x - w, 185 + i, 2, 1, '#ffb755');
  }
  for (const side of [-1, 1]) {
    const a = x + side * 32;
    box(a - 1, 165, 3, 40, ink);
    box(a - 1, 161, 3, 5, gold);
    box(a - 4, 169, 9, 10, ink);
    box(a - 3, 170, 7, 7, '#ff7832');
    box(a - 2, 170, 5, 6, '#fff19e');
    box(a - 4, 201, 9, 4, '#784432');
  }
  box(x - 1, 141, 2, 17, ink);
  box(x + 1, 141, 18, 9, '#b82c35');
  box(x + 5, 143, 5, 5, gold);
  disk(x, 176, 8, ink);
  disk(x, 176, 6, gold);
  disk(x, 176, 5, '#8c342e');
  for (let j = -3; j <= 3; j++) {
    box(x + j, 176 + j, 2, 1, '#fff3ce');
    box(x + j, 176 - j, 2, 1, '#fff3ce');
  }
}
function deposit(x: number, k: Kind) {
  oval(x, 204, 38, 7, '#293e3c');
  if (!k) {
    for (let j = 0; j < 8; j++) {
      const a = x + j * 7 - 26,
        h = 27 + ((j * 17) % 25);
      box(a - 1, 203 - h, 6, h, ink);
      for (let i = 0; i < h; i++) {
        box(a, 203 - i, 4, 1, i % 9 ? '#5caa49' : '#214538');
        box(a, 203 - i, 1, 1, '#bfdf62');
      }
      for (let i = 0; i < 10; i++) {
        box(a + i, 203 - h + Math.floor(i / 2), 4, 3, '#205743');
        box(a - i, 209 - h - Math.floor(i / 2), 3, 3, '#94c944');
      }
    }
    for (let i = 0; i < 3; i++) {
      const y = 198 + i * 4;
      box(x - 22, y, 29, 4, ink);
      box(x - 21, y, 27, 2, '#96c14c');
      box(x + 4, y, 3, 3, gold);
    }
    return;
  }
  for (let i = 0; i < 6; i++) {
    const a = x + i * 9 - 23,
      y = 193 - Math.round(Math.sin(i * 0.62) * 16);
    disk(a, y, 13, ink);
    disk(a, y - 1, 11, '#524859');
    disk(a - 3, y - 6, 6, '#77677a');
  }
  disk(x, 193, 13, ink);
  box(x - 13, 193, 27, 11, ink);
  for (const a of [x - 14, x + 12]) {
    box(a - 1, 181, 6, 24, ink);
    box(a, 181, 4, 22, '#aa6241');
    box(a, 181, 1, 22, '#efa451');
  }
  box(x - 21, 178, 45, 8, ink);
  box(x - 20, 179, 43, 5, '#b36a40');
  box(x - 20, 179, 43, 1, gold);
  for (let i = 0; i < 6; i++) {
    const a = x + (i % 2 ? 1 : -1) * (21 + i * 2),
      y = 199 - (i % 3) * 3;
    disk(a, y, 6, ink);
    disk(a, y, 5, k === 1 ? '#4580a2' : '#bf5230');
    box(a - 4, y - 3, 6, 5, colors[k]!);
    box(a - 2, y - 4, 4, 2, '#fff2c5');
  }
  for (let i = 0; i < 8; i++)
    for (const d of [-1, 1]) box(x + d * (5 + i), 199 + i, 2, 1, '#ad8b78');
}
function valley(s: State) {
  box(0, 146, 480, 124, '#315947');
  for (let j = 0; j < 850; j++) {
    const x = (j * 179) % 480,
      y = 148 + ((j * 37) % 117);
    box(x, y, 2 + (j % 7), 1, j % 3 ? '#477548' : '#1f4942');
    if (j % 17 === 0) box(x, y, 2, 2, '#e8ae54');
  }
  for (let i = 0; i < 29; i++) pine(i * 17, 161 + (i % 7), 9 + (i % 4));
  for (let i = 0; i < 480; i++) {
    const y = 208 + Math.round(6 * Math.sin(i / 38));
    box(i, y, 1, 19, '#704435');
    box(i, y, 1, 15, '#b27948');
    box(i, y + (i % 11), 1, 2, '#e4a756');
  }
  for (let i = 0; i < 52; i++) pine(i * 10, 274 + (i % 7), 19 + ((i * 7) % 21));
  for (let i = 0; i < 4; i++) {
    pine(i * 12, 200 + i * 6, 38);
    pine(480 - i * 9, 199 + i * 8, 42);
  }
  for (let i = 0; i < 75; i++) {
    const x = trail(i / 74);
    box(x - 8, 144 + i, 17, 1, '#84533c');
    box(x - 6, 144 + i, 13, 1, '#bc8254');
    box(x - 5 + (i % 9), 144 + i, 3, 1, '#de9e64');
  }
  tent(camp);
  s.mines.forEach((m, i) => {
    deposit(site(s.mines.length, i), m.kind);
  });
}
function miner(x: number, y: number, t: number) {
  oval(x, y, 7, 2, ink);
  box(x - 4, y - 10, 9, 11, ink);
  box(x - 3, y - 9, 7, 4, '#fcc177');
  box(x - 3, y - 5, 6, 4, '#e87938');
  for (let i = 0; i < 5; i++) box(x - i - 2, y - 14 + i, 5 + i * 2, 1, i === 4 ? '#c9803d' : gold);
  const swing = t % 12 < 6;
  for (let i = 0; i < 9; i++) box(x + 3 + i, y - 7 + (swing ? i - 3 : -i), 2, 2, '#6b3828');
  box(x + 9, y - (swing ? 5 : 16), 5, 4, '#c9e8ec');
}

function trail(t: number) {
  return 120 + Math.round(18 * Math.sin(t * Math.PI));
}
/** Where each worker was last drawn, by id. */
const walkers = new Map<number, { x: number; y: number }>();
const STRIDE = 13;
/** Draws the workers at their mines and in the camp, walking there when sent. */
function workers(s: State, fresh: boolean) {
  const places = new Map<number, number>();
  const spots = s.crew.map(({ id, at }) => {
    const n = places.get(at) ?? 0;
    places.set(at, n + 1);
    return at === CAMP
      ? { id, at, n, x: 45 + 13 * (n % 3), y: 202 + Math.floor(n / 3) * 11 }
      : {
          id,
          at,
          n,
          x: site(s.mines.length, at) - 26 + (n % 4) * 15,
          y: 213 - Math.floor(n / 4) * 9,
        };
  });
  spots.sort((a, b) => a.y - b.y);
  for (const { id, at, n, x, y } of spots) {
    const now = walkers.get(id) ?? { x: camp, y: 206 };
    const far = Math.hypot(x - now.x, y - now.y);
    const part = fresh || reduced.matches || far <= STRIDE ? 1 : STRIDE / far;
    now.x += (x - now.x) * part;
    now.y += (y - now.y) * part;
    walkers.set(id, now);
    if (part < 1) miner(Math.round(now.x), Math.round(now.y) - (s.left % 4 < 2 ? 2 : 0), 0);
    else miner(x, y, at === CAMP ? 0 : s.left + n * 3);
  }
}
const arrivals: number[][] = [[], [], []];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let background: ImageData | undefined;
let last = -1;
export function paint(s: State, splash = false, fresh = false) {
  if (splash) {
    c.save();
    c.scale(1.35, 1.35);
    c.translate(143, -30);
    scene(1);
    for (let i = 0; i < 6; i++) soldier(103 + i * 10, 125 + (i % 2) * 10, (i % 3) as Kind);
    monster(187, 135, 1, 0);
    monster(166, 118, 0, 0);
    monster(199, 108, 0, 4);
    c.restore();
    return;
  }
  if (!background || last !== s.level) {
    scene(s.level);
    valley(s);
    last = s.level;
    background = c.getImageData(0, 0, 480, 270);
  } else c.putImageData(background, 0, 0);
  for (const k of kinds) {
    const group = arrivals[k]!;
    if (s.phase !== 'mine') group.length = 0;
    else while (group.length < s.army[k]) group.push(fresh ? 0 : s.left);
  }
  let num = 0;
  for (const k of kinds)
    for (let i = 0; i < s.army[k]; i++) {
      const group = arrivals[k]!;
      const t = 1 - ((group[i] ?? s.left) - s.left) / 18;
      const x = 101 + (num % 6) * 12,
        y = 124 + Math.floor(num / 6) * 10;
      if (t >= 1 || reduced.matches) soldier(x, y, k);
      else {
        const a = Math.max(0, (t - 0.75) * 4);
        const b = Math.max(0, 1 - t / 0.75);
        const pathX = t < 0.15 ? camp + (22 * t) / 0.15 : trail(b);
        const px = pathX + (x - pathX) * a,
          py = 144 + 63 * b + (y - 144) * a;
        oval(px, py, 6, 2, '#442333');
        soldier(px, py - Math.abs(Math.round(Math.sin(t * 18) * 3)), k);
      }
      num++;
    }
  for (const f of s.foes) {
    const x = 180 + f.distance * 0.71,
      y = 126 + (f.id % 3) * 7;
    monster(x, y, f.kind, s.left + f.id);
    const top = y - (f.kind === 0 ? 54 : 34);
    box(x - 9, top, 18, 2, ink);
    box(x - 9, top, Math.ceil((18 * f.hp) / health(s, f.kind)), 2, '#ff5651');
  }
  if (s.phase === 'fight') {
    const p = (HZ - (s.left % HZ)) % HZ;
    if (p < 8)
      for (const k of kinds) {
        const d = s.targets[k];
        if (!d) continue;
        for (let i = 0; i < 8; i++) {
          const a = (p + i / 8) / 8;
          box(112 + (68 + d * 0.71) * a, 118 - 100 * a * (1 - a) - 4 * k, 3, 2, colors[k]!);
        }
      }
    if (s.flash)
      for (let i = 0; i < 38; i++)
        box(175 + i * 9, 145 - s.flash * ((i % 6) + 4), 6, 60, i % 2 ? gold : '#ff622a');
  } else if (s.phase === 'mine' || s.phase === 'plan') {
    workers(s, fresh);
  }
}
