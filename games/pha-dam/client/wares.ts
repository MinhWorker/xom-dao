/** Blocks, jars, firecrackers, drums and fruit, drawn in metres around their middle. */
import { FORMS, type Form, type Stuff } from '../server/game/pieces.js';
import { carved, chance, DYE, dot, line, oval, type Pen, polygon, print } from './ink.js';

const LINE = 0.075;

/** The outline of a block; a wheel is round and a roof has its weight at a third of its height. */
export function outline(form: Form, seed = 1): Path2D {
  const [w, h] = FORMS[form];
  if (form === 'o') return oval(0, 0, w / 2 - LINE / 2);
  const [iw, ih] = [w - LINE, h - LINE];
  if (form === 'r')
    return polygon(
      [-iw / 2, h / 3 - LINE / 2],
      [iw / 2, h / 3 - LINE / 2],
      [0, (-h * 2) / 3 + LINE],
    );
  return carved(iw, ih, 0.03, seed);
}

/** Bamboo: stems side by side, each with its knots. */
function bamboo(pen: Pen, form: Form, path: Path2D) {
  const [w, h] = FORMS[form];
  print(pen, path, DYE.straw, 0);
  pen.save();
  pen.clip(path);
  const rest = chance(w * 31 + h * 7);
  const along = w >= h;
  const [long, wide] = along ? [w, h] : [h, w];
  const stems = Math.max(2, Math.round(wide / 0.2));
  if (!along) pen.rotate(Math.PI / 2);
  for (let i = 0; i < stems; i++) {
    const y = -wide / 2 + (wide * (i + 0.5)) / stems;
    const t = wide / stems;
    pen.fillStyle = i % 2 ? DYE.straw : '#dcc05c';
    pen.fillRect(-long / 2, y - t / 2, long, t);
    pen.fillStyle = 'rgb(255 250 225 / 0.75)';
    pen.fillRect(-long / 2, y - t * 0.32, long, t * 0.2);
    if (i) line(pen, `M${-long / 2} ${y - t / 2} H${long / 2}`, 0.035);
    for (let x = -long / 2 + 0.2 + rest() * 0.4; x < long / 2; x += 0.55 + rest() * 0.25) {
      line(pen, `M${x} ${y - t / 2} V${y + t / 2}`, 0.05, DYE.brown);
      line(pen, `M${x + 0.05} ${y - t / 2} V${y + t / 2}`, 0.02);
    }
  }
  if (!along) pen.rotate(-Math.PI / 2);
  pen.restore();
  line(pen, path, LINE);
  // A red cord ties the bundle.
  if (long >= 1.2 && form !== 'r')
    for (const side of [-1, 1]) {
      const at = side * (long / 2 - 0.24);
      const d = along
        ? `M${at} ${-h / 2 + 0.03} V${h / 2 - 0.03}`
        : `M${-w / 2 + 0.03} ${at} H${w / 2 - 0.03}`;
      line(pen, d, 0.13);
      line(pen, d, 0.075, DYE.red);
    }
}

/** Earthenware from the kiln: white glaze, painted in indigo. */
function glazed(pen: Pen, form: Form, path: Path2D) {
  const [w, h] = FORMS[form];
  print(pen, path, DYE.shell, 0);
  pen.save();
  pen.clip(path);
  const blue = DYE.indigo;
  if (form === 'o') {
    for (const r of [0.33, 0.27]) line(pen, oval(0, 0, r), 0.035, blue);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      dot(pen, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.085, blue, 0.05, a);
    }
    dot(pen, 0, 0, 0.05, DYE.red);
  } else if (form === 'r') {
    pen.fillStyle = blue;
    pen.fillRect(-w / 2, h / 3 - 0.2, w, 0.08);
    for (let i = -2; i <= 2; i++)
      line(pen, `M${i * 0.36 - 0.16} .06 Q${i * 0.36} -.16 ${i * 0.36 + 0.16} .06`, 0.05, blue);
    dot(pen, 0, -0.28, 0.09, blue);
  } else {
    const along = w >= h;
    const [long, wide] = along ? [w, h] : [h, w];
    if (!along) pen.rotate(Math.PI / 2);
    const edge = Math.min(0.09, wide * 0.2);
    for (const side of [-1, 1])
      line(pen, `M${-long / 2} ${side * (wide / 2 - edge)} H${long / 2}`, 0.035, blue);
    const n = Math.max(1, Math.round(long / 0.6));
    for (let i = 0; i < n; i++) {
      const x = -long / 2 + (long * (i + 0.5)) / n;
      const r = Math.min(0.24, wide * 0.27);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        dot(pen, x + Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.5, blue, r * 0.3, a);
      }
      dot(pen, x, 0, r * 0.24, DYE.red);
      if (i) line(pen, `M${x - long / n / 2} ${-wide * 0.16} V${wide * 0.16}`, 0.035, blue);
    }
    if (!along) pen.rotate(-Math.PI / 2);
  }
  pen.restore();
  line(pen, path, LINE);
}

/** Stone: a dressed face with the marks of the chisel. */
function stone(pen: Pen, form: Form, path: Path2D) {
  const [w, h] = FORMS[form];
  print(pen, path, DYE.stone, 0);
  pen.save();
  pen.clip(path);
  const rest = chance(w * 17 + h * 5);
  pen.fillStyle = 'rgb(255 252 240 / 0.4)';
  pen.fillRect(-w / 2, form === 'r' ? -h : -h / 2, w, 0.13);
  pen.fillStyle = 'rgb(48 42 52 / 0.24)';
  pen.fillRect(-w / 2, h / (form === 'r' ? 3 : 2) - 0.14, w, 0.16);
  const marks = Math.round(w * h * 13) + 3;
  for (let i = 0; i < marks; i++) {
    const [x, y] = [(rest() - 0.5) * w, (rest() - 0.5) * h];
    line(pen, `M${x} ${y} l${0.07 + rest() * 0.09} ${-0.04 - rest() * 0.05}`, 0.035);
  }
  pen.restore();
  line(pen, path, LINE + 0.015);
}

const STUFF: Record<Stuff, (pen: Pen, form: Form, path: Path2D) => void> = {
  t: bamboo,
  s: glazed,
  d: stone,
};

/** A block, `worn` 0 to 2: cracks run across it as it gives. */
export function block(pen: Pen, stuff: Stuff, form: Form, worn: number) {
  const path = outline(form, stuff.charCodeAt(0) + form.charCodeAt(0));
  STUFF[stuff](pen, form, path);
  if (!worn) return;
  const [w, h] = FORMS[form];
  const rest = chance(worn * 77 + w * 13);
  pen.save();
  pen.clip(path);
  for (let i = 0; i < worn * 2; i++) {
    let [x, y] = [(rest() - 0.5) * w * 0.8, rest() < 0.5 ? -h / 2 : h / 2];
    const down = y < 0 ? 1 : -1;
    let d = `M${x} ${y}`;
    for (let k = 0; k < 4; k++) {
      x += (rest() - 0.5) * 0.4;
      y += down * h * 0.24;
      d += ` L${x} ${y}`;
    }
    line(pen, d, 0.1, DYE.shell);
    line(pen, d, 0.055);
  }
  pen.restore();
}

export function jar(pen: Pen) {
  const belly = new Path2D('M-.16 -.3 C-.4 -.2 -.36 .3 -.2 .36 H.2 C.36 .3 .4 -.2 .16 -.3 Z');
  print(pen, belly, DYE.yellow, 0.07);
  pen.save();
  pen.clip(belly);
  dot(pen, -0.18, 0, 0.06, DYE.shell, 0.2, 0.1);
  pen.restore();
  print(pen, polygon([0, -0.15], [0.15, 0.03], [0, 0.21], [-0.15, 0.03]), DYE.red, 0.045);
  line(pen, 'M-.05 .03 H.05 M0 -.02 V.08', 0.035, DYE.straw);
  print(pen, new Path2D('M-.2 -.37 H.2 V-.27 H-.2 Z'), DYE.red, 0.06);
}

export function crackers(pen: Pen) {
  const path = carved(0.74, 0.74, 0.02, 5);
  print(pen, path, DYE.red, 0);
  pen.save();
  pen.clip(path);
  for (let i = 0; i < 4; i++) {
    const x = -0.28 + i * 0.187;
    pen.fillStyle = i % 2 ? DYE.brick : DYE.red;
    pen.fillRect(x - 0.09, -0.4, 0.187, 0.8);
    pen.fillStyle = 'rgb(255 226 190 / 0.55)';
    pen.fillRect(x - 0.05, -0.4, 0.035, 0.8);
    line(pen, `M${x + 0.093} -.4 V.4`, 0.03);
  }
  pen.fillStyle = DYE.yellow;
  pen.fillRect(-0.4, -0.13, 0.8, 0.26);
  line(pen, 'M-.4 -.13 H.4 M-.4 .13 H.4', 0.045);
  line(pen, 'M-.16 0 H.16 M0 -.08 V.08 M-.1 -.07 L.1 .07 M.1 -.07 L-.1 .07', 0.035, DYE.brick);
  pen.restore();
  line(pen, path, LINE);
  line(pen, 'M.05 -.38 C.1 -.55 .24 -.46 .27 -.6', 0.06);
}

export function drum(pen: Pen) {
  const path = new Path2D(
    'M-.44 -.4 H.44 C.56 -.2 .56 .2 .44 .4 H-.44 C-.56 .2 -.56 -.2 -.44 -.4 Z',
  );
  print(pen, path, DYE.red, 0.07);
  line(pen, 'M-.3 -.36 C-.38 -.1 -.38 .1 -.3 .36 M.3 -.36 C.38 -.1 .38 .1 .3 .36', 0.035);
  for (const y of [-0.36, 0.36]) {
    print(pen, new Path2D(`M-.5 ${y - 0.075} H.5 V${y + 0.075} H-.5 Z`), DYE.shell, 0.055);
    for (let i = 0; i < 6; i++) dot(pen, -0.4 + i * 0.16, y, 0.03, DYE.ink);
  }
  print(pen, oval(0, 0, 0.17), DYE.yellow, 0.05);
  line(pen, 'M0 0 C.07 -.12 .12 0 0 0 C-.07 .12 -.12 0 0 0', 0.045);
}

function orange(pen: Pen) {
  print(pen, oval(0, 0, 0.33), '#ee8a25', 0.07);
  line(pen, 'M-.19 -.12 A.23 .23 0 0 1 .02 -.24', 0.06, DYE.shell);
  for (const [x, y] of [
    [0.1, 0.05],
    [-0.06, 0.16],
    [0.16, -0.1],
    [0.06, 0.2],
  ] as const)
    dot(pen, x, y, 0.02, DYE.brick);
  print(
    pen,
    new Path2D('M.02 -.3 C.1 -.52 .34 -.5 .4 -.4 C.3 -.26 .14 -.24 .02 -.3 Z'),
    DYE.green,
    0.05,
  );
}

/** Its point is to the right, where it flies. */
function chilli(pen: Pen) {
  print(
    pen,
    new Path2D(
      'M-.42 -.16 C-.1 -.34 .34 -.2 .66 .16 C.28 .2 -.16 .3 -.42 .16 C-.5 .06 -.5 -.06 -.42 -.16 Z',
    ),
    DYE.red,
    0.07,
  );
  line(pen, 'M-.28 -.1 C-.06 -.18 .12 -.13 .3 -.03', 0.055, DYE.pink);
  print(
    pen,
    new Path2D('M-.36 -.2 C-.3 -.06 -.3 .08 -.36 .2 C-.56 .16 -.58 -.14 -.36 -.2 Z'),
    DYE.green,
    0.06,
  );
  line(pen, 'M-.52 0 C-.62 -.04 -.68 -.12 -.7 -.2', 0.08);
}

export function longan(pen: Pen, r = 0.23) {
  print(pen, oval(0, 0, r), '#b98546', 0.06);
  line(
    pen,
    `M${-r * 0.5} ${-r * 0.35} A${r * 0.65} ${r * 0.65} 0 0 1 ${r * 0.05} ${-r * 0.62}`,
    0.045,
    DYE.shell,
  );
  dot(pen, r * 0.25, r * 0.3, 0.025, DYE.brown);
}

function longans(pen: Pen) {
  line(pen, 'M0 -.1 C0 -.3 .08 -.42 .2 -.5 M0 -.2 L-.15 .1 M0 -.2 L.18 .1', 0.06);
  print(
    pen,
    new Path2D('M.08 -.36 C.24 -.56 .46 -.5 .52 -.38 C.38 -.24 .2 -.24 .08 -.36 Z'),
    DYE.green,
    0.05,
  );
  for (const [x, y] of [
    [-0.17, 0.08],
    [0.19, 0.08],
    [0.01, -0.08],
  ] as const) {
    pen.save();
    pen.translate(x, y);
    longan(pen, 0.2);
    pen.restore();
  }
}

function durian(pen: Pen) {
  const spikes = 17;
  const path = new Path2D();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i * Math.PI) / spikes;
    const r = i % 2 ? 0.43 : 0.56;
    path.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.96);
  }
  path.closePath();
  print(pen, path, '#8f9a35', 0.075);
  for (const [r, n] of [
    [0.31, 9],
    [0.13, 4],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n + r;
      const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
      print(
        pen,
        polygon([x - 0.07, y + 0.06], [x + 0.07, y + 0.06], [x, y - 0.08]),
        DYE.straw,
        0.035,
      );
    }
  line(pen, 'M0 -.5 C.02 -.62 .1 -.7 .16 -.72', 0.12, DYE.ink);
}

function banana(pen: Pen) {
  print(
    pen,
    new Path2D(
      'M-.42 -.26 C-.36 .1 -.02 .26 .42 .1 C.5 .1 .5 .2 .44 .24 C.06 .52 -.5 .38 -.54 -.22 C-.54 -.3 -.44 -.32 -.42 -.26 Z',
    ),
    DYE.yellow,
    0.07,
  );
  line(pen, 'M-.44 -.06 C-.34 .2 0 .36 .32 .24', 0.04, DYE.brown);
  line(pen, 'M-.48 -.28 L-.5 -.4', 0.11);
  dot(pen, 0.46, 0.17, 0.05, DYE.ink);
}

function jackfruit(pen: Pen) {
  const path = oval(0, 0, 0.5, 0.46);
  print(pen, path, '#a3ad42', 0);
  pen.save();
  pen.clip(path);
  for (let row = -4; row <= 4; row++)
    for (let i = -4; i <= 4; i++) {
      const [x, y] = [i * 0.15 + (row % 2) * 0.075, row * 0.125];
      dot(pen, x, y, 0.052, '#5f7a2c');
      dot(pen, x - 0.015, y - 0.02, 0.026, DYE.straw);
    }
  pen.restore();
  line(pen, path, 0.08);
  line(pen, 'M0 -.45 C.02 -.58 .08 -.64 .16 -.66', 0.12);
  print(
    pen,
    new Path2D('M.06 -.52 C.2 -.7 .42 -.64 .48 -.52 C.34 -.4 .18 -.42 .06 -.52 Z'),
    DYE.green,
    0.05,
  );
}

export const FRUIT_PRINTS: Record<string, (pen: Pen) => void> = {
  cam: orange,
  ot: chilli,
  nhan: longans,
  hat: longan,
  sau: durian,
  chuoi: banana,
  mit: jackfruit,
};
