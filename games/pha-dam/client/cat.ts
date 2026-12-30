/** The village cat at the sling, in metres; (0, 0) is where it sits on the ground, looking right. */
import { DYE, dot, line, oval, type Pen, print } from './ink.js';

export type Look = 'wait' | 'aim' | 'joy' | 'sulk' | 'blink';

export function catBody(pen: Pen) {
  // Tail, back, haunch.
  const tail = 'M-.75 -.25 C-1.35 -.2 -1.5 -.85 -1.2 -1.2 C-1.05 -1.36 -.9 -1.2 -1.02 -1.08';
  line(pen, tail, 0.3);
  line(pen, tail, 0.18, DYE.yellow);
  line(pen, 'M-1.36 -.62 L-1.2 -.6 M-1.33 -.9 L-1.16 -.84', 0.07);
  const back = new Path2D(
    'M.42 -1.75 C.72 -1.2 .74 -.6 .62 0 H-.62 C-1.02 -.2 -.98 -.8 -.72 -1.15 C-.52 -1.45 -.4 -1.6 -.34 -1.8 Z',
  );
  print(pen, back, DYE.yellow, 0);
  pen.save();
  pen.clip(back);
  dot(pen, 0.42, -0.85, 0.34, DYE.shell, 0.8, 0.1);
  for (const d of [
    'M-1 -.95 C-.75 -.98 -.6 -.9 -.5 -.78',
    'M-1.05 -.62 C-.8 -.66 -.66 -.6 -.54 -.48',
    'M-.8 -1.3 C-.6 -1.3 -.46 -1.22 -.36 -1.1',
  ])
    line(pen, d, 0.11);
  pen.restore();
  line(pen, back, 0.085);
  line(pen, 'M-.08 -.02 C-.42 -.12 -.5 -.6 -.16 -.72', 0.07);
  print(pen, oval(0.1, -0.09, 0.3, 0.12), DYE.shell, 0.07);
  print(pen, oval(0.6, -0.09, 0.24, 0.11), DYE.shell, 0.07);
}

/** Around the middle of the head. */
export function catHead(pen: Pen, look: Look) {
  for (const side of [-1, 1]) {
    print(
      pen,
      new Path2D(`M${side * 0.2} -.42 L${side * 0.5} -.9 L${side * 0.66} -.22 Z`),
      DYE.yellow,
      0.08,
    );
    print(
      pen,
      new Path2D(`M${side * 0.34} -.46 L${side * 0.47} -.68 L${side * 0.54} -.36 Z`),
      DYE.pink,
      0,
    );
  }
  const round = oval(0, 0, 0.72, 0.6);
  print(pen, round, DYE.yellow, 0);
  pen.save();
  pen.clip(round);
  dot(pen, 0.12, 0.3, 0.42, DYE.shell, 0.32);
  line(pen, 'M-.02 -.62 V-.34 M-.2 -.6 L-.15 -.38 M.18 -.6 L.13 -.38', 0.09);
  line(pen, 'M-.76 -.02 L-.52 .02 M-.74 .2 L-.5 .16 M.78 -.02 L.6 .02', 0.08);
  pen.restore();
  line(pen, round, 0.085);
  for (const x of [-0.2, 0.36]) {
    if (look === 'joy') line(pen, `M${x - 0.13} -.06 Q${x} -.26 ${x + 0.13} -.06`, 0.08);
    else if (look === 'blink') line(pen, `M${x - 0.13} -.1 Q${x} -.02 ${x + 0.13} -.1`, 0.07);
    else {
      print(pen, oval(x, -0.1, 0.15, look === 'aim' ? 0.1 : 0.15), DYE.shell, 0.06);
      dot(
        pen,
        x + (look === 'sulk' ? -0.03 : 0.05),
        look === 'sulk' ? -0.05 : -0.1,
        0.055,
        DYE.ink,
        0.09,
      );
      if (look === 'aim' || look === 'sulk') {
        const tilt = (x > 0 ? 1 : -1) * (look === 'aim' ? 0.05 : -0.05);
        line(
          pen,
          `M${x - 0.17} ${-0.24 - tilt} L${x + 0.17} ${-0.24 + tilt * -1 + (x > 0 ? 0 : 0.02)}`,
          0.07,
        );
      }
    }
  }
  print(pen, new Path2D('M.03 .08 H.21 L.12 .18 Z'), DYE.red, 0.045);
  if (look === 'joy')
    print(
      pen,
      new Path2D('M-.08 .24 C.04 .28 .2 .28 .32 .24 C.28 .46 -.02 .48 -.08 .24 Z'),
      DYE.red,
      0.05,
    );
  else if (look === 'sulk') line(pen, 'M-.06 .36 Q.12 .24 .3 .36', 0.055);
  else line(pen, 'M-.08 .26 Q.03 .36 .12 .22 Q.22 .36 .32 .26', 0.055);
  line(pen, 'M.44 .12 L.86 .02 M.45 .2 L.9 .2 M-.24 .14 L-.62 .08 M-.24 .22 L-.62 .26', 0.03);
}

export function collar(pen: Pen) {
  line(pen, 'M-.42 0 C-.2 .16 .24 .16 .46 0', 0.2);
  line(pen, 'M-.42 0 C-.2 .16 .24 .16 .46 0', 0.11, DYE.red);
  print(pen, oval(0.08, 0.19, 0.11), DYE.straw, 0.05);
  line(pen, 'M.08 .2 V.27', 0.035);
}
