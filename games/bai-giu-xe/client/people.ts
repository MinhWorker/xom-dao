/** Customers and the man who keeps the lot, built in code. They face +x and are about 0.9 high. */
import { type BufferGeometry, ConeGeometry, SphereGeometry, TorusGeometry } from 'three';
import { PAINTS } from './looks.js';
import { ball, bent, disc, Model, slab, type Three } from './model.js';
import { badge } from './vehicles.js';

const SKIN = ['#f3c79d', '#e0a878', '#f7d3ae', '#c98d5e'];
const HAIR = ['#2b211f', '#4a2f22', '#1f2233'];
const CLOTH = ['#33415c', '#5a4636', '#3f3f4a', '#2f5a68'];

function face(m: Model, y: number, r: number, skin: string) {
  m.add(ball(r), skin, { at: [0, y, 0], scale: [0.95, 1, 1] });
  for (const z of [-0.075, 0.075]) {
    m.add(ball(0.026), '#23212b', { at: [r * 0.88, y + 0.005, z], scale: [0.6, 1.25, 1] });
    m.add(ball(0.03), skin, { at: [0, y - 0.01, Math.sign(z) * r * 0.98] });
    m.add(ball(0.03), '#f08f7a', {
      at: [r * 0.8, y - 0.06, z * 1.55],
      scale: [0.5, 0.7, 1],
    });
  }
  m.add(ball(0.028), '#8c2f2b', { at: [r * 0.9, y - 0.075, 0], scale: [0.5, 0.6, 1.2] });
}

const arm = (m: Model, side: number, to: Three, sleeve: string, skin: string) => {
  const from: Three = [0, 0.47, side * 0.13];
  const elbow: Three = [to[0] * 0.45, (0.47 + to[1]) / 2 - 0.02, side * 0.215];
  m.add(bent([from, elbow, to], 0.044, 8, 7), sleeve);
  m.add(ball(0.052), skin, { at: to });
};

const LOOKS = 4;
const made = new Map<string, BufferGeometry>();

/** A customer whose helmet and shirt say which vehicle is theirs. */
export function customer(colour: number, who: number): BufferGeometry {
  const look = who % LOOKS;
  const key = `${colour}/${look}`;
  const known = made.get(key);
  if (known) return known;
  const p = PAINTS[colour] ?? PAINTS[0];
  const m = new Model();
  const skin = SKIN[look] as string;
  const cloth = CLOTH[look] as string;
  for (const z of [-0.075, 0.075]) {
    m.bar([0, 0.04, z], [0, 0.26, z * 0.9], 0.055, cloth, 0.065);
    m.add(ball(0.065), '#f4efe4', { at: [0.03, 0.035, z], scale: [1.35, 0.6, 0.9] });
  }
  if (look === 1) m.add(new ConeGeometry(0.19, 0.3, 16), p.dark, { at: [0, 0.28, 0] });
  m.add(ball(1), [p.dark, p.paint], { at: [0, 0.38, 0], scale: [0.135, 0.19, 0.165] });
  if (look === 0) {
    arm(m, 1, [0.17, 0.4, 0.13], p.paint, skin);
    arm(m, -1, [0.17, 0.4, -0.13], p.paint, skin);
    m.box(0.02, 0.1, 0.15, '#ffffff', [0.2, 0.44, 0], [0, 0, 0.5]);
  } else if (look === 1) {
    arm(m, 1, [0.02, 0.27, 0.22], p.paint, skin);
    arm(m, -1, [0.1, 0.66, -0.23], p.paint, skin);
    m.add(slab(0.15, 0.15, 0.07, 0.03, 0.02), '#d98a3d', { at: [0.02, 0.1, 0.25] });
  } else if (look === 2) {
    arm(m, 1, [0.02, 0.3, 0.21], p.paint, skin);
    arm(m, -1, [0.02, 0.3, -0.21], p.paint, skin);
    m.add(slab(0.13, 0.24, 0.24, 0.05, 0.03), '#4a4f63', { at: [-0.16, 0.28, 0] });
  } else {
    arm(m, 1, [0.13, 0.33, 0.17], p.paint, skin);
    arm(m, -1, [0.13, 0.33, -0.17], p.paint, skin);
    m.add(slab(0.19, 0.17, 0.26, 0.04, 0.02), '#f3ead0', { at: [0.2, 0.25, 0] });
    m.add(ball(0.06), '#5bbf4a', { at: [0.2, 0.44, 0.05] });
    m.add(ball(0.055), '#ff8a3c', { at: [0.21, 0.44, -0.05] });
  }
  const y = 0.68;
  face(m, y, 0.17, skin);
  if (look === 1)
    m.add(ball(0.16), HAIR[1] as string, { at: [-0.09, y - 0.09, 0], scale: [0.7, 1.15, 1.05] });
  else m.add(ball(0.165), HAIR[look % 3] as string, { at: [-0.035, y - 0.01, 0] });
  // The helmet.
  m.add(new SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2), p.paint, {
    at: [-0.01, y + 0.035, 0],
    scale: [0.205, 0.185, 0.2],
  });
  m.add(new TorusGeometry(0.195, 0.018, 6, 22), p.dark, {
    at: [-0.01, y + 0.04, 0],
    turn: [Math.PI / 2, 0, 0],
  });
  m.add(slab(0.13, 0.03, 0.26, 0.06, 0.01), p.dark, {
    at: [0.21, y + 0.03, 0],
    turn: [0, 0, -0.15],
  });
  badge(m, p, 0.098, [-0.02, y + 0.215, 0], [0, -Math.PI / 2, 0]);
  const shape = m.build();
  made.set(key, shape);
  return shape;
}

/** The keeper without his right arm: that one waves. */
export function keeper(): { body: BufferGeometry; arm: BufferGeometry } {
  const m = new Model();
  const skin = '#c98d5e';
  for (const z of [-0.09, 0.09]) {
    m.bar([0, 0.04, z], [0, 0.2, z], 0.05, skin, 0.055);
    m.bar([0, 0.16, z], [0, 0.32, z * 0.9], 0.085, '#3a5a8c', 0.085);
    m.add(ball(0.065), '#2f6fb3', { at: [0.04, 0.03, z], scale: [1.4, 0.45, 0.95] });
  }
  m.add(ball(1), ['#e9e4d6', '#ffffff'], { at: [0.015, 0.45, 0], scale: [0.18, 0.21, 0.195] });
  m.add(
    bent(
      [
        [0.1, 0.4, 0.15],
        [0.05, 0.62, 0.12],
        [-0.1, 0.63, 0],
        [0.05, 0.62, -0.12],
        [0.12, 0.46, -0.13],
      ],
      0.042,
    ),
    '#ffd23f',
  );
  arm(m, 1, [0.14, 0.36, 0.2], skin, skin);
  m.box(0.02, 0.09, 0.13, '#ff9fc8', [0.2, 0.4, 0.18], [0, 0, 0.4]);
  face(m, 0.78, 0.185, skin);
  m.add(
    bent(
      [
        [0.18, 0.745, -0.07],
        [0.205, 0.755, 0],
        [0.18, 0.745, 0.07],
      ],
      0.022,
      8,
    ),
    '#2b211f',
  );
  m.add(ball(0.035), '#ffd23f', { at: [0.235, 0.71, 0] });
  m.add(new SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#2f7d5b', {
    at: [-0.01, 0.84, 0],
    scale: [0.2, 0.16, 0.2],
  });
  m.add(disc(0.16, 0.03, 18), '#1f5a40', { at: [0.13, 0.85, 0], scale: [1, 1, 1.1] });
  const wave = new Model();
  wave.add(
    bent(
      [
        [0, 0, 0],
        [0.05, 0.12, -0.1],
        [0.08, 0.3, -0.12],
      ],
      0.045,
      8,
      7,
    ),
    skin,
  );
  wave.add(ball(0.06), skin, { at: [0.08, 0.32, -0.12] });
  return { body: m.build(), arm: wave.build() };
}
/** Where the waving arm is joined on. */
export const SHOULDER: Three = [0, 0.55, -0.14];
