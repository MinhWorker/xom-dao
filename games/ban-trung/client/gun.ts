/**
 * The gun: cut out of a shipping box and held together with tape, an egg tray and a bottle cap.
 * Every part is a plank of board (`plank`) with the wave showing on its cut edge.
 */
import {
  type CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Shape,
} from 'three';

import { GUN } from '../server/game/model.js';
import { CUP } from './layout.js';

const THICK = 0.13;

export interface GunMaps {
  board: CanvasTexture;
  edge: CanvasTexture;
  print: CanvasTexture;
  dial: CanvasTexture;
}

function canvas(size: number, paint: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  paint(el.getContext('2d') as CanvasRenderingContext2D);
  return el;
}

/** The barrel's printed front, over the board: arrows and a stamp the child kept. */
export function paintPrint(board: HTMLCanvasElement) {
  return canvas(512, (c) => {
    c.drawImage(board, 0, 0, 512, 512);
    c.globalAlpha = 0.8;
    c.fillStyle = '#c03a22';
    c.font = '700 80px Mali, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('DỄ VỠ', 256, 212);
    for (const x of [212, 300]) {
      c.beginPath();
      c.moveTo(x, 268);
      c.lineTo(x + 32, 308);
      c.lineTo(x + 11, 308);
      c.lineTo(x + 11, 346);
      c.lineTo(x - 11, 346);
      c.lineTo(x - 11, 308);
      c.lineTo(x - 32, 308);
      c.fill();
    }
  });
}

/** The dial behind the barrel, with the angles ticked off in pen. */
export function paintDial(board: HTMLCanvasElement) {
  return canvas(512, (c) => {
    c.drawImage(board, 0, 0, 512, 512);
    c.strokeStyle = '#2d3a4c';
    c.lineCap = 'round';
    for (let i = -8; i <= 8; i++) {
      const a = (i * Math.PI) / 18;
      const long = i % 3 === 0 ? 52 : 26;
      c.lineWidth = i % 3 === 0 ? 9 : 6;
      c.beginPath();
      c.moveTo(256 + Math.sin(a) * 236, 256 - Math.cos(a) * 236);
      c.lineTo(256 + Math.sin(a) * (236 - long), 256 - Math.cos(a) * (236 - long));
      c.stroke();
    }
  });
}

/** A piece of board cut to `shape`, its picture spread over `span` eggs. */
function plank(
  shape: Shape,
  face: Material,
  side: Material,
  span: number,
  deep = THICK,
  rise = 0.5,
) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: deep,
    bevelEnabled: false,
    curveSegments: 28,
  });
  const uv = geometry.getAttribute('uv');
  const at = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(normal.getZ(i)) > 0.5) {
      uv.setXY(i, at.getX(i) / span + 0.5, at.getY(i) / span + rise);
    } else {
      uv.setXY(i, (at.getX(i) + at.getY(i)) * 1.7, at.getZ(i) / deep);
    }
  }
  return new Mesh(geometry, [face, side]);
}

function rect(x: number, y: number, w: number, h: number) {
  const shape = new Shape();
  shape.moveTo(x, y);
  shape.lineTo(x + w, y);
  shape.lineTo(x + w, y + h);
  shape.lineTo(x, y + h);
  return shape;
}

export class Gun {
  readonly group = new Group();
  private readonly barrel = new Group();

  constructor(maps: GunMaps) {
    const card = (map: CanvasTexture, color = '#ffffff') =>
      new MeshStandardMaterial({ map, color, roughness: 0.95 });
    const face = card(maps.board);
    const back = card(maps.board, '#a88a6c');
    const edge = card(maps.edge);
    const band = new MeshStandardMaterial({ color: '#c8402e', roughness: 0.6 });
    const tape = new MeshStandardMaterial({
      color: '#ecd9a0',
      roughness: 0.4,
      transparent: true,
      opacity: 0.86,
    });

    const dial = new Shape();
    dial.absarc(0, 0, 1.42, -0.2, Math.PI + 0.2, false);
    const disc = plank(dial, card(maps.dial, '#c9a27c'), edge, 2.9);
    disc.position.z = -1.1;

    // The foot: two layers of board, the back one long enough to carry the cup.
    const foot = plank(rect(-1.75, -1.2, 3.5, 0.62), face, edge, 3.5);
    foot.position.z = 0.95;
    const foot2 = plank(rect(-3.75, -1.2, 5.9, 0.42), back, edge, 5.9);
    foot2.position.z = -0.6;

    // The barrel: a square tube, its near wall cut lower so the egg shows.
    const far = plank(rect(-0.66, -0.62, 1.32, 2.3), back, edge, 2.3);
    far.position.z = -0.72;
    const near = new Shape();
    near.moveTo(-0.66, -0.7);
    near.lineTo(0.66, -0.7);
    near.lineTo(0.66, 1.56);
    near.quadraticCurveTo(0, 1.06, -0.66, 1.56);
    const front = plank(near, card(maps.print, '#fff3df'), edge, 2.4, THICK, 0.3);
    front.position.z = 0.55;
    for (const x of [-0.66, 0.66 - THICK]) {
      const wall = plank(rect(x, -0.62, THICK, 2.3), edge, face, 1);
      wall.scale.z = 1.27 / THICK;
      wall.position.z = -0.6;
      this.barrel.add(wall);
    }
    // A collar of a second layer round the mouth.
    const collar = new Shape();
    collar.moveTo(-0.78, 0.98);
    collar.lineTo(0.78, 0.98);
    collar.lineTo(0.78, 1.5);
    collar.quadraticCurveTo(0, 0.96, -0.78, 1.5);
    const rim = plank(collar, face, edge, 1.6);
    rim.position.z = 0.55 + THICK;
    const strip = plank(rect(-0.79, -0.5, 1.58, 0.25), tape, tape, 1, 0.02);
    strip.position.z = 0.72;
    strip.rotation.z = 0.06;

    const cap = new Mesh(
      new CylinderGeometry(0.21, 0.24, 0.12, 21),
      new MeshStandardMaterial({ color: '#f2c744', roughness: 0.4, metalness: 0.15 }),
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, -0.32, 0.78);
    const star = new Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.05 : 0.125;
      star.lineTo(Math.sin((i / 10) * 6.2832) * r, Math.cos((i / 10) * 6.2832) * r);
    }
    const mark = plank(star, band, band, 1, 0.01);
    mark.position.set(0, -0.32, 0.845);
    this.barrel.add(far, front, rim, strip, cap, mark);

    // The cup of an egg tray where the next egg waits.
    const cup = new Shape();
    cup.moveTo(-0.5, -0.78);
    cup.lineTo(0.5, -0.78);
    cup.lineTo(0.68, 0.1);
    cup.quadraticCurveTo(0.4, -0.06, 0.34, -0.02);
    cup.quadraticCurveTo(0, -0.3, -0.34, -0.02);
    cup.quadraticCurveTo(-0.4, -0.06, -0.68, 0.1);
    const pulp = new MeshStandardMaterial({ color: '#a9b0b6', roughness: 1 });
    const holder = plank(
      cup,
      pulp,
      new MeshStandardMaterial({ color: '#d5dade', roughness: 1 }),
      1,
    );
    holder.position.set(CUP.x - GUN.x, GUN.y - CUP.y - 0.02, 0.75);

    const lean = new Group();
    lean.rotation.x = 0.2;
    lean.add(this.barrel);
    this.group.add(disc, foot2, foot, lean, holder);
    // Leaning towards the eye a little shows the cut edges on top of every plank.
    for (const part of [disc, foot, foot2, holder]) part.rotation.x = 0.16;
  }

  /** `angle` is from straight up (radians), `kick` how far it is knocked back (eggs). */
  pose(angle: number, kick: number) {
    this.barrel.rotation.z = -angle;
    this.barrel.position.set(-Math.sin(angle) * kick, -Math.cos(angle) * kick, 0);
  }
}
