/** Small words for pictures written as SVG text. */

export const p = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
/** A stroke with round ends. */
export const s = (d: string, colour: string, width: number, more = '') =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const e = (cx: number, cy: number, rx: number, ry: number, fill: string, turn = 0) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${turn ? ` transform="rotate(${turn} ${cx} ${cy})"` : ''}/>`;
export const c = (cx: number, cy: number, r: number, fill: string) => e(cx, cy, r, r, fill);
export const r = (x: number, y: number, w: number, h: number, round: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${fill}"/>`;
/** A solid thing: light catches its upper left, its lower right lies in shade. */
export const lit = (...parts: string[]) => `<g filter="url(#lit)">${parts.join('')}</g>`;
/** The same for small things. */
export const small = (...parts: string[]) => `<g filter="url(#lit-s)">${parts.join('')}</g>`;
export const move = (x: number, y: number, body: string, turn = 0, size = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${body}</g>`;
export const flip = (x: number, body: string) =>
  `<g transform="translate(${x * 2} 0) scale(-1 1)">${body}</g>`;

const light = (id: string, shade: number, rim: number) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
<feOffset in="SourceAlpha" dx="${-shade}" dy="${-shade * 1.3}" result="o"/>
<feComposite in="SourceAlpha" in2="o" operator="out" result="a"/>
<feFlood flood-color="#1c0f2e" flood-opacity="0.36"/><feComposite in2="a" operator="in" result="dark"/>
<feOffset in="SourceAlpha" dx="${rim}" dy="${rim * 1.2}" result="q"/>
<feComposite in="SourceAlpha" in2="q" operator="out" result="b"/>
<feFlood flood-color="#ffe3b0" flood-opacity="0.55"/><feComposite in2="b" operator="in" result="edge"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="dark"/><feMergeNode in="edge"/></feMerge></filter>`;

export const svg = (w: number, h: number, body: string, view = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}"><defs>${light('lit', 7, 2.4)}${light('lit-s', 3, 1.4)}</defs>${body}</svg>`;

/** An angry eye that looks left; `size` is its radius. */
export const eye = (x: number, y: number, size: number, colour = '#fff4d6', lid = '#241428') =>
  `${c(x, y, size, colour)}${c(x - size * 0.35, y + size * 0.1, size * 0.45, '#1b0f1e')}${s(
    `M${x - size * 1.25} ${y - size * 0.35}L${x + size * 1.1} ${y - size * 1.15}`,
    lid,
    size * 0.62,
  )}`;
/** Teeth along a line, pointing down (or up, `h` below zero). */
export const teeth = (x: number, y: number, n: number, w: number, h: number, fill = '#fff4dc') =>
  p(
    Array.from({ length: n }, (_, i) => `M${x + i * w} ${y}l${w / 2} ${h}l${w / 2} ${-h}z`).join(
      '',
    ),
    fill,
  );
