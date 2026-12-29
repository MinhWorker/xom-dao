import { HZ, health, type Kind, kinds, type State } from '../server/game/PassGame.js';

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
let background: ImageData | undefined;
let last = -1;
export function paint(s: State, splash = false) {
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
    last = s.level;
    background = c.getImageData(0, 0, 480, 160);
  } else c.putImageData(background, 0, 0);
  let num = 0;
  for (const k of kinds)
    for (let i = 0; i < s.army[k]; i++) {
      soldier(101 + (num % 6) * 12, 124 + Math.floor(num / 6) * 10, k);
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
    s.mines.forEach((m, i) => {
      const x = 232 + i * 90;
      for (let j = 0; j < 8; j++)
        disk(x + ((j * 13) % 31), 132 - (j % 3) * 5, 6, j % 2 ? ink : colors[m.kind]!);
      for (let j = 0; j < m.workers; j++) {
        const y = 136 + Math.round(Math.sin(s.left / 3 + j) * 2);
        soldier(x - 11 - j * 10, y, m.kind);
        box(x - 9 - j * 10, y - 14, 8, 3, gold);
      }
    });
  }
}
