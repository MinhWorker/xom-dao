/** The wedding party, each drawn in a circle of radius 1 around its middle, looking left. */
import { DYE, dot, line, oval, type Pen, print } from './ink.js';

export type Mood = 'calm' | 'blink' | 'fright' | 'hurt';

const COATS = [DYE.red, DYE.green, DYE.yellow, DYE.indigo];

function tail(pen: Pen) {
  const d = 'M.62 .62 C1.25 .95 1.75 .55 1.5 .1 C1.32 -.2 1 -.02 1.16 .2';
  line(pen, d, 0.3);
  line(pen, d, 0.13, DYE.pink);
}

function ears(pen: Pen, back = false) {
  const spots = back ? ([[0.52, -0.82]] as const) : ([[-0.18, -0.92]] as const);
  for (const [x, y] of spots) {
    print(pen, oval(x, y, 0.4, 0.42), DYE.fur, 0.12);
    dot(pen, x + 0.02, y + 0.03, 0.22, DYE.pink, 0.24);
  }
}

function body(pen: Pen, coat: string, trim: string = DYE.shell) {
  const round = oval(0, 0, 0.94, 0.95);
  print(pen, round, DYE.fur, 0);
  pen.save();
  pen.clip(round);
  // The coat, folded over in front.
  print(
    pen,
    new Path2D('M-1.1 .3 C-.6 .52 -.1 .34 .3 -.05 C.6 -.2 .9 -.25 1.2 -.3 L1.2 1.2 L-1.1 1.2 Z'),
    coat,
    0,
  );
  line(pen, 'M-1.1 .3 C-.6 .52 -.1 .34 .3 -.05 C.6 -.2 .9 -.25 1.2 -.3', 0.26, DYE.ink);
  line(pen, 'M-1.1 .3 C-.6 .52 -.1 .34 .3 -.05 C.6 -.2 .9 -.25 1.2 -.3', 0.12, trim);
  line(pen, 'M-.12 .42 C-.02 .65 -.02 .8 -.06 1', 0.07);
  for (const [x, y] of [
    [0.35, 0.42],
    [0.66, 0.1],
    [0.7, 0.62],
    [-0.45, 0.72],
  ] as const) {
    dot(pen, x, y, 0.085, trim);
  }
  pen.restore();
  line(pen, round, 0.13);
}

function face(pen: Pen, mood: Mood) {
  // The long nose the prints give every rat.
  print(
    pen,
    new Path2D('M-.5 -.52 C-.85 -.42 -1.12 -.2 -1.36 .02 C-1.12 .3 -.75 .34 -.42 .26'),
    DYE.fur,
    0,
  );
  line(pen, 'M-.55 -.55 C-.88 -.44 -1.14 -.22 -1.36 .02 C-1.12 .3 -.75 .36 -.42 .28', 0.11);
  dot(pen, -1.34, -0.02, 0.14, DYE.red);
  line(pen, 'M-.86 .08 L-.5 -.02 M-.84 .17 L-.46 .16', 0.05);
  if (mood === 'fright') print(pen, oval(-0.82, 0.3, 0.13, 0.17), DYE.brick, 0.07);
  else print(pen, new Path2D('M-.98 .24 L-.96 .46 L-.8 .46 L-.8 .28 Z'), DYE.shell, 0.06);
  const eye = (x: number, y: number, r: number) => {
    if (mood === 'blink') {
      line(pen, `M${x - r} ${y} Q${x} ${y + r * 0.7} ${x + r} ${y}`, 0.09);
      return;
    }
    if (mood === 'hurt') {
      const k = r * 0.75;
      line(pen, `M${x - k} ${y - k} L${x + k} ${y + k} M${x + k} ${y - k} L${x - k} ${y + k}`, 0.1);
      return;
    }
    const wide = mood === 'fright' ? 1.25 : 1;
    print(pen, oval(x, y, r * wide, r * wide * 1.08), DYE.shell, 0.075);
    dot(pen, x - r * 0.3, y + r * 0.08, r * (mood === 'fright' ? 0.34 : 0.55), DYE.ink);
  };
  eye(-0.62, -0.26, 0.17);
  eye(-0.16, -0.3, 0.24);
}

/** A small one: `n` picks its coat and what it wears. */
export function small(pen: Pen, mood: Mood, n: number) {
  const coat = COATS[n % COATS.length] as string;
  tail(pen);
  ears(pen, true);
  body(pen, coat, coat === DYE.yellow ? DYE.red : DYE.straw);
  ears(pen);
  if (n % 3 === 0) {
    // A band around the brow.
    line(pen, 'M-.6 -.62 C-.2 -.8 .4 -.78 .82 -.45', 0.24);
    line(pen, 'M-.6 -.62 C-.2 -.8 .4 -.78 .82 -.45', 0.12, DYE.red);
  }
  face(pen, mood);
}

export function fat(pen: Pen, mood: Mood) {
  tail(pen);
  ears(pen, true);
  body(pen, DYE.jade, DYE.yellow);
  // Rings of a turban.
  for (const [y, w, fill] of [
    [-0.72, 0.62, DYE.indigo],
    [-0.9, 0.5, DYE.sky],
    [-1.06, 0.36, DYE.indigo],
  ] as const)
    print(pen, oval(0.12, y, w, 0.17, -0.08), fill, 0.08);
  ears(pen);
  face(pen, mood);
}

export function guard(pen: Pen, mood: Mood) {
  tail(pen);
  body(pen, DYE.brick, DYE.straw);
  // A cooking pot for a helmet, handle and all.
  print(pen, new Path2D('M.72 -.92 C1.1 -1.1 1.2 -.7 .86 -.62'), null, 0.14);
  print(
    pen,
    new Path2D('M-.92 -.44 C-.98 -1.2 -.4 -1.42 .06 -1.4 C.6 -1.4 1 -1.1 .94 -.42 Z'),
    '#6f6a63',
    0.12,
  );
  line(pen, 'M-1.04 -.42 L1.04 -.4', 0.24);
  line(pen, 'M-1.02 -.42 L1.02 -.4', 0.1, DYE.stone);
  line(pen, 'M-.6 -.8 C-.55 -1.05 -.35 -1.2 -.1 -1.22', 0.09, DYE.shell);
  pen.save();
  pen.translate(0, 0.12);
  face(pen, mood);
  pen.restore();
}

export function bride(pen: Pen, mood: Mood) {
  tail(pen);
  // The veil behind her.
  print(
    pen,
    new Path2D(
      'M-.5 -1.05 C.5 -1.4 1.25 -.8 1.2 .1 C1.2 .5 1.3 .75 1.42 .98 C.9 1.1 .4 .9 .2 .6 Z',
    ),
    DYE.red,
    0.12,
  );
  body(pen, DYE.pink, DYE.red);
  ears(pen);
  print(
    pen,
    new Path2D('M-.7 -.72 C-.2 -1.05 .5 -1 .95 -.5 C.5 -.72 0 -.76 -.7 -.72 Z'),
    DYE.red,
    0.09,
  );
  for (const [x, y] of [
    [-0.42, -0.86],
    [0, -0.98],
    [0.44, -0.9],
  ] as const) {
    print(pen, oval(x, y, 0.13), DYE.yellow, 0.06);
    dot(pen, x, y, 0.05, DYE.red);
  }
  face(pen, mood);
  if (mood !== 'blink' && mood !== 'hurt')
    line(pen, 'M-.36 -.5 L-.46 -.62 M-.18 -.57 L-.2 -.7 M0 -.52 L.08 -.64', 0.06);
  dot(pen, -0.3, 0.1, 0.12, 'rgb(207 63 39 / 0.55)');
}

export function groom(pen: Pen, mood: Mood) {
  tail(pen);
  // The wings of a mandarin's hat.
  for (const side of [-1, 1])
    print(
      pen,
      new Path2D(
        `M${side * 0.5} -1.12 C${side * 0.9} -1.42 ${side * 1.5} -1.36 ${side * 1.56} -1.14 C${side * 1.5} -.94 ${side * 0.9} -.98 ${side * 0.5} -1.02 Z`,
      ),
      DYE.indigo,
      0.08,
    );
  ears(pen, true);
  body(pen, DYE.yellow, DYE.red);
  print(pen, oval(0.32, 0.52, 0.27), DYE.red, 0.08);
  line(pen, 'M.2 .52 H.44 M.32 .4 V.64', 0.07, DYE.straw);
  print(
    pen,
    new Path2D(
      'M-.62 -.68 L-.6 -1.05 L-.34 -1.08 L-.3 -1.5 C0 -1.62 .4 -1.6 .56 -1.44 L.6 -1.06 L.82 -1 L.86 -.6 C.4 -.8 -.2 -.84 -.62 -.68 Z',
    ),
    DYE.ink,
    0.08,
  );
  line(pen, 'M-.56 -.86 C-.1 -1 .4 -.98 .82 -.8', 0.12, DYE.yellow);
  dot(pen, 0.12, -1.28, 0.14, DYE.red);
  ears(pen);
  face(pen, mood);
  line(pen, 'M-.95 .3 C-1.1 .5 -1.12 .7 -1.05 .85 M-.75 .36 C-.72 .55 -.76 .74 -.86 .86', 0.07);
}
