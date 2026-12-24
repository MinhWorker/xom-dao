/** The signs that tell the pens apart besides their colour: a disc, a star, a triangle, a square. */
import { type BufferGeometry, ExtrudeGeometry, Shape } from 'three';

function outline(index: number, r: number): Shape {
  const s = new Shape();
  const corners = (n: number, turn: number, inner = 1) => {
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2;
      const at = i % 2 ? r * inner : r;
      if (i) s.lineTo(Math.cos(a) * at, Math.sin(a) * at);
      else s.moveTo(Math.cos(a) * at, Math.sin(a) * at);
    }
    s.closePath();
  };
  if (index % 4 === 0) s.absarc(0, 0, r * 0.82, 0, Math.PI * 2, false);
  else if (index % 4 === 1) corners(10, Math.PI / 2, 0.48);
  else if (index % 4 === 2) corners(3, Math.PI / 2);
  else corners(4, Math.PI / 4);
  return s;
}

/** Facing +z, standing upright. */
export function emblem(index: number, r: number, depth: number): BufferGeometry {
  return new ExtrudeGeometry(outline(index, r), { depth, bevelEnabled: false, curveSegments: 18 });
}
