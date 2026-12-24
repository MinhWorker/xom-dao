/** The ground in one picture: paving, the road round the lot, the lot itself and all that is painted on them. */
import * as THREE from 'three';
import type { Lot } from '../server/game/lot.js';
import { LANE, type Site } from './layout.js';
import type { Look } from './looks.js';
import { hash } from './model.js';

/** How far the picture goes from the lot's middle, in cells. */
const REACH = { x: 17, z: 15 };

const shade = (color: string, by: number) =>
  `#${new THREE.Color(color).offsetHSL(0, 0, by).getHexString()}`;

export function ground(lot: Lot, site: Site, look: Look, low: boolean): THREE.Mesh {
  const px = low ? 44 : 76;
  const el = document.createElement('canvas');
  el.width = REACH.x * 2 * px;
  el.height = REACH.z * 2 * px;
  const g = el.getContext('2d') as CanvasRenderingContext2D;
  g.scale(px, px);
  g.translate(REACH.x, REACH.z);
  paving(g, look);
  const { ring, bays, pick } = site;
  road(g, site, look);
  lotFloor(g, lot, site, look);

  // The waiting places.
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const left = ring.x + LANE + 0.06;
  const right = left + 2.18;
  const [top, foot] = [(bays[0]?.z ?? 0) - 0.49, (bays.at(-1)?.z ?? 0) + 0.49];
  g.fillStyle = shade(look.road, 0.07);
  round(g, left - 0.14, top - 0.1, right - left + 0.26, foot - top + 0.2, 0.16);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 0.055;
  for (let i = 0; i <= bays.length; i++) {
    const z = top + i * 0.98;
    g.beginPath();
    g.moveTo(left + 0.05, z);
    g.lineTo(right, z);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(right, top);
  g.lineTo(right, foot);
  g.stroke();

  // Where the queue stands, and where vehicles are handed over.
  const [first, last] = [site.queue[0], site.queue.at(-1)];
  if (first && last) {
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.lineWidth = 0.56;
    g.beginPath();
    for (const [i, s] of site.queue.entries()) i ? g.lineTo(s.x, s.z) : g.moveTo(s.x, s.z);
    g.stroke();
    g.fillStyle = '#ffd21f';
    g.beginPath();
    g.arc(first.x, first.z, 0.34, 0, 7);
    g.fill();
    g.fillStyle = shade(look.walk[0], 0.02);
    g.beginPath();
    g.arc(first.x, first.z, 0.25, 0, 7);
    g.fill();
  }
  g.save();
  round(g, pick.x - LANE + 0.06, pick.z - 0.62, LANE * 2 - 0.12, 1.3, 0.08);
  g.clip();
  g.strokeStyle = '#ffd21f';
  g.lineWidth = 0.13;
  for (let k = -2; k < 9; k++) {
    g.beginPath();
    g.moveTo(pick.x - 0.8, pick.z - 1.2 + k * 0.32);
    g.lineTo(pick.x + 0.8, pick.z - 0.4 + k * 0.32 - 1.2);
    g.stroke();
  }
  g.restore();

  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(REACH.x * 2, REACH.z * 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map, roughness: 0.95 }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Cement tiles laid corner to corner, as on every sidewalk in town. */
function paving(g: CanvasRenderingContext2D, look: Look) {
  g.fillStyle = shade(look.walk[0], -0.08);
  g.fillRect(-REACH.x, -REACH.z, REACH.x * 2, REACH.z * 2);
  const s = 0.62;
  for (let i = -Math.ceil(REACH.x / s); i < REACH.x / s; i++)
    for (let j = -Math.ceil(REACH.z / s); j < REACH.z / s; j++) {
      const base = look.walk[(i + j) & 1 ? 0 : 1] as string;
      g.fillStyle = shade(base, (hash(i, j) - 0.5) * 0.05);
      g.fillRect(i * s + 0.015, j * s + 0.015, s - 0.03, s - 0.03);
      g.fillStyle = shade(base, (i + j) & 1 ? 0.045 : -0.045);
      g.beginPath();
      g.moveTo((i + 0.5) * s, j * s + 0.13);
      g.lineTo((i + 1) * s - 0.13, (j + 0.5) * s);
      g.lineTo((i + 0.5) * s, (j + 1) * s - 0.13);
      g.lineTo(i * s + 0.13, (j + 0.5) * s);
      g.fill();
    }
}

function road(g: CanvasRenderingContext2D, { ring }: Site, look: Look) {
  const path = (wide: number, color: string) => {
    g.fillStyle = color;
    round(g, -ring.x - wide, -ring.z - wide, (ring.x + wide) * 2, (ring.z + wide) * 2, 0.35 + wide);
    g.fill();
    g.fillRect(ring.x - wide, 0, wide * 2, REACH.z);
  };
  path(LANE + 0.14, shade(look.walk[1], 0.14));
  path(LANE + 0.02, look.road);
  // Worn by the wheels.
  g.strokeStyle = shade(look.road, 0.05);
  g.lineWidth = 0.3;
  round(g, -ring.x, -ring.z, ring.x * 2, ring.z * 2, 0.5);
  g.stroke();
  g.beginPath();
  g.moveTo(ring.x, ring.z - 0.3);
  g.lineTo(ring.x, REACH.z);
  g.stroke();
  for (let n = 0; n < 420; n++) {
    const side = hash(n, 1) < 0.5;
    const [u, v] = [hash(n, 2) * 2 - 1, (hash(n, 3) - 0.5) * LANE * 1.9];
    const s = hash(n, 4) < 0.5 ? -1 : 1;
    const [x, z] = side ? [u * ring.x, s * ring.z + v] : [s * ring.x + v, u * ring.z];
    g.fillStyle = hash(n, 5) < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.13)';
    g.fillRect(x, z, 0.03 + hash(n, 6) * 0.04, 0.03);
  }
}

function lotFloor(g: CanvasRenderingContext2D, lot: Lot, { half }: Site, look: Look) {
  const { width, height } = lot;
  g.fillStyle = shade(look.lot, -0.12);
  round(g, -half.x - 0.13, -half.z - 0.13, width + 0.26, height + 0.26, 0.14);
  g.fill();
  for (let i = 0; i < width * height; i++) {
    const [c, r] = [i % width, Math.floor(i / width)];
    const [x, z] = [c - half.x, r - half.z];
    g.fillStyle = shade(look.lot, ((c + r) & 1 ? 0.03 : -0.012) + (hash(c, r, 9) - 0.5) * 0.02);
    g.fillRect(x, z, 1.002, 1.002);
    if (hash(c, r, 11) < 0.36) {
      const [ox, oz] = [x + 0.3 + hash(c, r, 12) * 0.4, z + 0.3 + hash(c, r, 13) * 0.4];
      const s = 0.1 + hash(c, r, 14) * 0.14;
      g.fillStyle = 'rgba(40,34,40,0.13)';
      g.beginPath();
      g.ellipse(ox, oz, s, s * 0.7, hash(c, r, 15) * 3, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(ox + s, oz + s * 0.5, s * 0.3, 0, 7);
      g.fill();
    }
    if (hash(c, r, 21) < 0.2) {
      g.strokeStyle = 'rgba(40,34,40,0.2)';
      g.lineWidth = 0.02;
      g.beginPath();
      let [px, pz] = [x + hash(c, r, 22), z + 0.05];
      g.moveTo(px, pz);
      for (let n = 0; n < 5; n++) {
        px += (hash(c, r, 23, n) - 0.5) * 0.24;
        pz += 0.17;
        g.lineTo(px, pz);
      }
      g.stroke();
    }
  }
  // Small crosses of paint where the cells meet.
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 0.045;
  for (let c = 0; c <= width; c++)
    for (let r = 0; r <= height; r++) {
      const [x, z] = [c - half.x, r - half.z];
      g.beginPath();
      g.moveTo(Math.max(-half.x, x - 0.12), z);
      g.lineTo(Math.min(half.x, x + 0.12), z);
      g.moveTo(x, Math.max(-half.z, z - 0.12));
      g.lineTo(x, Math.min(half.z, z + 0.12));
      g.stroke();
    }
}
