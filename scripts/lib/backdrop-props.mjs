// What stands on the water and the quay in the Bến's backdrops, as SVG in the units of a 2400×1080
// canvas. A `floating` thing stands on a waterline (its own y = 0) and comes with its mirror image.

/** Places drawings on the water: `up` to draw over the water, `down` for the water to mirror. */
export function floating(things) {
  const at = ({ x, y, scale = 1, flip = 1, art }, turn) =>
    `<g transform="translate(${x} ${y}) scale(${scale * flip} ${scale * turn})">${art}</g>`;
  return {
    up: things.map((t) => at(t, 1)).join(''),
    down: things.map((t) => at(t, -1)).join(''),
  };
}

/** A junk of Hạ Long: battened sails over a dark wooden hull. */
export function junk({
  sail = '#c8482c',
  shade = '#8a2a22',
  hull = '#4a2a20',
  rail = '#8a5434',
  lamp = '#ffd88a',
} = {}) {
  const batten = (x, w, top, foot, lean) => {
    const lines = [];
    for (let k = 1; k < 7; k++) {
      const t = k / 7;
      const y = top + (foot - top) * t;
      lines.push(
        `M${x - w * (0.36 + 0.14 * t) + lean * (1 - t)} ${y + 8} L${x + w * (0.4 + 0.12 * t) + lean * (1 - t)} ${y - 8}`,
      );
    }
    return `<path d="M${x - w * 0.3 + lean} ${top + 16} Q${x} ${top - 18} ${x + w * 0.34 + lean} ${top - 10} Q${x + w * 0.66} ${(top + foot) / 2} ${x + w * 0.52} ${foot} L${x - w * 0.5} ${foot + 8} Q${x - w * 0.52} ${(top + foot) / 2} ${x - w * 0.3 + lean} ${top + 16} Z" fill="${sail}"/>
      <path d="M${x + w * 0.1 + lean} ${top - 14} L${x + w * 0.34 + lean} ${top - 10} Q${x + w * 0.66} ${(top + foot) / 2} ${x + w * 0.52} ${foot} L${x + w * 0.08} ${foot + 3} Z" fill="${shade}" opacity="0.6"/>
      <path d="${lines.join(' ')}" stroke="${shade}" stroke-width="4" fill="none"/>`;
  };
  return `
    <path d="M-96 -46 V-300 M10 -46 V-372 M112 -46 V-260" stroke="${hull}" stroke-width="8"/>
    ${batten(-104, 104, -280, -84, 8)}${batten(6, 138, -350, -78, 10)}${batten(116, 92, -236, -92, 6)}
    <path d="M-196 -58 C-150 -40 120 -40 176 -84 L206 -92 C196 -40 170 -6 130 4 H-130 C-168 -2 -190 -28 -196 -58 Z" fill="${hull}"/>
    <path d="M-196 -58 C-150 -40 120 -40 176 -84 L206 -92 L203 -76 C120 -26 -150 -26 -193 -44 Z" fill="${rail}"/>
    <path d="M84 -58 V-104 H164 V-80 Z" fill="${rail}"/><path d="M76 -104 L88 -118 H168 L176 -104 Z" fill="${hull}"/>
    <path d="M98 -94 h14 v18 h-14 Z M122 -94 h14 v18 h-14 Z M146 -94 h10 v14 h-10 Z" fill="${lamp}"/>
    <path d="M-150 -30 h8 v8 h-8 Z M-110 -26 h8 v8 h-8 Z M-70 -24 h8 v8 h-8 Z M-30 -23 h8 v8 h-8 Z M10 -24 h8 v8 h-8 Z M50 -27 h8 v8 h-8 Z" fill="${lamp}" opacity="0.8"/>`;
}

/** A fishing boat of the central coast: a painted hull with eyes, a cabin and a flag. */
export function fishingBoat({
  hull = '#2b7fc4',
  stripe = '#e8463a',
  trim = '#f6efe0',
  cabin = '#3aa89a',
  roof = '#d9553f',
  wood = '#6b4632',
  glass = '#24405c',
  lit = false,
} = {}) {
  return `
    <path d="M-28 -92 V-236 M-28 -226 L120 -70 M-28 -226 L-176 -84" stroke="${wood}" stroke-width="6" fill="none"/>
    <path d="M-28 -238 Q-8 -246 10 -238 T44 -238 V-192 Q26 -184 8 -192 T-28 -192 Z" fill="#da251d"/><path d="M8 -230 l3.6 10 10.4 0.4 -8.2 6.4 2.8 10 -8.6 -5.8 -8.6 5.8 2.8 -10 -8.2 -6.4 10.4 -0.4 Z" fill="#ffde00"/>
    <path d="M20 -74 V-142 H130 V-74 Z" fill="${cabin}"/><path d="M92 -142 H130 V-74 H92 Z" fill="#0b1c2c" opacity="0.22"/>
    <path d="M8 -142 L22 -160 H136 L144 -142 Z" fill="${roof}"/>
    <path d="M32 -130 h24 v24 h-24 Z M66 -130 h24 v24 h-24 Z M100 -130 h20 v24 h-20 Z" fill="${lit ? '#ffd98a' : glass}"/>
    <path d="M-214 -118 C-160 -66 90 -60 190 -92 C184 -40 158 -8 128 6 H-120 C-168 -6 -204 -60 -214 -118 Z" fill="${hull}"/>
    <path d="M-214 -118 C-160 -66 90 -60 190 -92 L187 -76 C90 -46 -158 -52 -209 -98 Z" fill="${trim}"/>
    <path d="M-196 -62 C-140 -30 80 -26 176 -52 L168 -34 C80 -12 -130 -14 -183 -40 Z" fill="${stripe}"/>
    <path d="M-60 4 C40 -2 120 -30 186 -76 C176 -30 152 -4 128 6 Z" fill="#0b1c2c" opacity="0.25"/>
    <ellipse cx="-160" cy="-68" rx="17" ry="10" fill="#fff"/><circle cx="-164" cy="-68" r="6" fill="#10151c"/>
    <path d="M-128 -84 q14 -26 40 -14 q26 -12 34 16 Z" fill="${wood}"/>
    <circle cx="160" cy="-72" r="15" fill="none" stroke="#f3efe6" stroke-width="7"/>`;
}

/** A thúng, the round basket boat. */
export function basketBoat({ rim = '#d9b06a', body = '#7a5230' } = {}) {
  return `<path d="M-62 -34 C-58 -4 -34 6 0 6 C34 6 58 -4 62 -34 Z" fill="${body}"/>
    <path d="M-54 -22 L-30 4 M-30 -20 L0 6 M0 -20 L30 4 M30 -20 L46 -2 M54 -22 L30 4 M30 -20 L0 6 M0 -20 L-30 4 M-30 -20 L-46 -2" stroke="${rim}" stroke-width="3" opacity="0.55"/>
    <ellipse cx="0" cy="-34" rx="64" ry="13" fill="${rim}"/><ellipse cx="0" cy="-33" rx="54" ry="8" fill="#3a2618"/>
    <path d="M-14 -34 L58 -92" stroke="${rim}" stroke-width="6" stroke-linecap="round"/><path d="M50 -84 l26 -22 l4 8 l-22 22 Z" fill="${rim}"/>`;
}

/** A low sampan with a mat roof. */
export function sampan({ hull = '#3a2a2c', roof = '#8a6a48', lamp } = {}) {
  return `<path d="M-60 -26 C-56 -74 48 -78 60 -30 Z" fill="${roof}"/><path d="M-30 -62 V-26 M0 -68 V-26 M30 -62 V-26" stroke="${hull}" stroke-width="4" opacity="0.6"/>
    <path d="M-150 -44 C-100 -20 100 -20 150 -44 C128 -8 100 6 76 6 H-76 C-100 6 -128 -8 -150 -44 Z" fill="${hull}"/>
    ${lamp ? `<path d="M80 -28 V-70" stroke="${hull}" stroke-width="4"/><ellipse cx="80" cy="-60" rx="9" ry="12" fill="${lamp}"/>` : ''}`;
}

/** A house on stilts over the water, `w` wide; its windows glow with `lamp`. */
export function stiltHouse({ w = 200, h = 120, wall, dark, roof, lamp, sign = '' }) {
  const stilt = (x) => `M${x} 6 V-60`;
  const n = Math.max(3, Math.round(w / 56));
  const xs = Array.from({ length: n }, (_, k) => -w / 2 + 12 + (k * (w - 24)) / (n - 1));
  const windows = Array.from({ length: Math.floor(w / 62) }, (_, k) => {
    const x = -w / 2 + 20 + k * 62;
    return `<path d="M${x} ${-h - 24} h34 v44 h-34 Z" fill="${lamp}"/><path d="M${x + 17} ${-h - 24} v44 M${x} ${-h - 4} h34" stroke="${dark}" stroke-width="4"/>`;
  }).join('');
  return `<path d="${xs.map(stilt).join(' ')}" stroke="${dark}" stroke-width="9"/><path d="M${-w / 2} -34 L${w / 2} -20" stroke="${dark}" stroke-width="5"/>
    <path d="M${-w / 2 - 22} -62 H${w / 2 + 22} V-50 H${-w / 2 - 22} Z" fill="${dark}"/>
    <path d="M${-w / 2} -62 V${-h - 52} H${w / 2} V-62 Z" fill="${wall}"/><path d="M${w * 0.18} -62 V${-h - 52} H${w / 2} V-62 Z" fill="${dark}" opacity="0.45"/>
    <path d="M${-w / 2} ${-h + 30} H${w / 2}" stroke="${dark}" stroke-width="4" opacity="0.6"/>${windows}
    <path d="M${-w / 2 - 34} ${-h - 40} L${-w / 2 + 18} ${-h - 104} H${w / 2 - 18} L${w / 2 + 34} ${-h - 40} Z" fill="${roof}"/>
    <path d="M${-w / 2 - 34} ${-h - 40} H${w / 2 + 34} v9 H${-w / 2 - 34} Z" fill="${dark}"/>
    <path d="${Array.from({ length: Math.floor(w / 22) }, (_, k) => `M${-w / 2 + 14 + k * 22} ${-h - 100} L${-w / 2 - 12 + k * 24} ${-h - 42}`).join(' ')}" stroke="${dark}" stroke-width="3" opacity="0.45"/>
    ${sign}`;
}

/** A pagoda tower of `floors` storeys. */
export function pagoda({ floors = 5, wall, dark, roof, lamp }) {
  let out = `<path d="M-96 6 V-26 H96 V6 Z" fill="${dark}"/>`;
  let y = -26;
  for (let k = 0; k < floors; k++) {
    const w = 74 - k * 9;
    const h = 52 - k * 3;
    out += `<path d="M${-w} ${y} V${y - h} H${w} V${y} Z" fill="${wall}"/><path d="M${w * 0.3} ${y} V${y - h} H${w} V${y} Z" fill="${dark}" opacity="0.4"/>
      <path d="M-13 ${y - 4} V${y - h + 16} Q0 ${y - h + 4} 13 ${y - h + 16} V${y - 4} Z M${-w + 12} ${y - 14} v-18 h14 v18 Z M${w - 26} ${y - 14} v-18 h14 v18 Z" fill="${lamp}"/>`;
    y -= h;
    const e = w + 36;
    out += `<path d="M${-e} ${y - 6} Q${-w * 0.8} ${y - 4} ${-w * 0.72} ${y - 30} H${w * 0.72} Q${w * 0.8} ${y - 4} ${e} ${y - 6} Q${w} ${y + 10} ${w * 0.8} ${y + 8} H${-w * 0.8} Q${-w} ${y + 10} ${-e} ${y - 6} Z" fill="${roof}"/>`;
    y -= 28;
  }
  return `${out}<path d="M-5 ${y} L0 ${y - 74} L5 ${y} Z" fill="${dark}"/><circle cx="0" cy="${y - 24}" r="9" fill="${lamp}"/>`;
}

/** A lighthouse on its rock. */
export function lighthouse({
  wall = '#e9e6f2',
  band = '#c9484a',
  dark = '#1b2036',
  lamp = '#fff0b8',
  rock = '#1a2036',
}) {
  return `<path d="M-150 8 C-140 -34 -96 -30 -78 -62 C-40 -84 44 -84 78 -56 C100 -28 146 -30 160 8 Z" fill="${rock}"/>
    <path d="M-40 -66 L-27 -300 H27 L40 -66 Z" fill="${wall}"/><path d="M10 -66 L8 -300 H27 L40 -66 Z" fill="${dark}" opacity="0.4"/>
    <path d="M-37 -120 L-33 -180 H33 L37 -120 Z M-30 -238 L-27 -290 H27 L30 -238 Z" fill="${band}"/>
    <path d="M-40 -300 H40 V-312 H-40 Z" fill="${dark}"/><path d="M-22 -312 V-350 H22 V-312 Z" fill="${lamp}"/><path d="M-22 -312 V-350 M0 -312 V-350 M22 -312 V-350" stroke="${dark}" stroke-width="4"/>
    <path d="M-30 -350 Q0 -392 30 -350 Z" fill="${band}"/><path d="M0 -372 V-392" stroke="${dark}" stroke-width="5"/>
    <path d="M-9 -70 V-96 Q0 -106 9 -96 V-70 Z M-6 -204 h12 v18 h-12 Z" fill="${lamp}"/>`;
}

/** An iron bollard on the quay with a rope round it. */
export function bollard({
  x,
  y,
  scale = 1,
  iron = '#2a2c38',
  light = '#6b7088',
  rope = '#b08a58',
}) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <ellipse cx="0" cy="0" rx="74" ry="22" fill="#05060c" opacity="0.45"/>
    <path d="M-44 0 C-34 -30 -34 -70 -40 -92 H40 C34 -70 34 -30 44 0 C30 14 -30 14 -44 0 Z" fill="${iron}"/>
    <path d="M-34 -4 C-26 -34 -26 -66 -30 -88 H-12 C-10 -60 -12 -30 -18 4 Z" fill="${light}" opacity="0.7"/>
    <ellipse cx="0" cy="-100" rx="58" ry="20" fill="${iron}"/><path d="M-58 -100 V-116 H58 V-100 Z" fill="${iron}"/><ellipse cx="0" cy="-117" rx="58" ry="19" fill="${light}"/><ellipse cx="6" cy="-116" rx="44" ry="13" fill="${iron}" opacity="0.45"/>
    ${[-18, -34, -50].map((dy) => `<path d="M-41 ${dy - 6} Q0 ${dy + 16} 41 ${dy - 6}" fill="none" stroke="${rope}" stroke-width="13"/><path d="M-41 ${dy - 1} Q0 ${dy + 21} 41 ${dy - 1}" fill="none" stroke="#3a2614" stroke-width="3" opacity="0.6"/>`).join('')}</g>`;
}

/** A coil of rope lying on the deck. */
export function coil({ x, y, scale = 1, rope = '#b08a58', dark = '#5a3f24' }) {
  const rings = [0, 1, 2, 3].map(
    (k) =>
      `<ellipse cx="0" cy="${-k * 11}" rx="${92 - k * 7}" ry="${29 - k * 3}" fill="none" stroke="${dark}" stroke-width="20"/><ellipse cx="0" cy="${-k * 11 - 3}" rx="${92 - k * 7}" ry="${29 - k * 3}" fill="none" stroke="${rope}" stroke-width="12" stroke-dasharray="11 4"/>`,
  );
  return `<g transform="translate(${x} ${y}) scale(${scale})"><ellipse cx="6" cy="10" rx="116" ry="36" fill="#05060c" opacity="0.4"/>${rings.join('')}</g>`;
}

export function barrel({ x, y, scale = 1, wood = '#7a4f32', dark = '#3d2519', hoop = '#8b8f9c' }) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><ellipse cx="8" cy="0" rx="92" ry="24" fill="#05060c" opacity="0.45"/>
    <path d="M-58 -168 C-82 -110 -82 -56 -58 0 Q0 24 58 0 C82 -56 82 -110 58 -168 Z" fill="${wood}"/>
    <path d="M14 -152 C28 -104 28 -56 14 16 Q42 12 58 0 C82 -56 82 -110 58 -168 Z" fill="${dark}" opacity="0.6"/>
    <path d="M-34 -160 C-48 -108 -48 -52 -34 10 M-8 -154 C-14 -104 -14 -52 -8 16 M22 -156 C32 -104 32 -52 22 14" stroke="${dark}" stroke-width="4" fill="none"/>
    <path d="M-69 -134 Q0 -108 69 -134 L72 -118 Q0 -92 -72 -118 Z M-72 -46 Q0 -20 72 -46 L69 -30 Q0 -4 -69 -30 Z" fill="${hoop}"/>
    <ellipse cx="0" cy="-168" rx="58" ry="17" fill="${wood}"/><ellipse cx="0" cy="-168" rx="48" ry="12" fill="${dark}"/></g>`;
}

/** A crate, for fruit or fish. */
export function crate({ x, y, scale = 1, wood = '#a9773f', dark = '#4f331c', fill = '' }) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M-104 10 L120 14 L150 -10 L-60 -20 Z" fill="#05060c" opacity="0.4"/>
    ${fill}<path d="M-96 0 V-96 H72 V8 Z" fill="${wood}"/><path d="M72 8 V-96 L112 -112 V-14 Z" fill="${dark}"/>
    <path d="M-96 -64 H72 M-96 -30 L72 -26" stroke="${dark}" stroke-width="7"/><path d="M-84 -96 V0 M60 -96 V6" stroke="${dark}" stroke-width="13" opacity="0.6"/></g>`;
}

/** A pole with paper lanterns hung from its arm. */
export function lampPost({
  x,
  y,
  h = 620,
  scale = 1,
  wood = '#2a1d1c',
  light = '#5b4034',
  lamps = ['#ff9d3c'],
  core = '#fff0b0',
  arm = 1,
}) {
  const lantern = (
    ly,
    c,
  ) => `<path d="M0 ${ly - 60} V${ly - 46}" stroke="${wood}" stroke-width="5"/>
    <ellipse cx="0" cy="${ly}" rx="46" ry="54" fill="${c}"/><ellipse cx="-4" cy="${ly + 2}" rx="29" ry="42" fill="${core}" opacity="0.85"/>
    <path d="M-43 ${ly - 20} Q0 ${ly - 8} 43 ${ly - 20} M-46 ${ly} Q0 ${ly + 13} 46 ${ly} M-43 ${ly + 20} Q0 ${ly + 34} 43 ${ly + 20}" stroke="${c}" stroke-width="4" fill="none"/>
    <path d="M-20 ${ly - 56} H20 V${ly - 44} H-20 Z M-18 ${ly + 46} H18 V${ly + 58} H-18 Z" fill="${wood}"/><path d="M-7 ${ly + 58} V${ly + 88} M7 ${ly + 58} V${ly + 84} M0 ${ly + 58} V${ly + 94}" stroke="${c}" stroke-width="4"/>`;
  return `<g transform="translate(${x} ${y}) scale(${scale})"><ellipse cx="0" cy="0" rx="46" ry="13" fill="#05060c" opacity="0.5"/>
    <path d="M-15 4 L-11 ${-h} H11 L15 4 Z" fill="${wood}"/><path d="M-11 4 L-8 ${-h} H-1 L-3 4 Z" fill="${light}"/>
    <path d="M${-46 * arm} ${-h + 24} H${168 * arm} v17 H${-46 * arm} Z" fill="${wood}"/><path d="M0 ${-h + 110} L${84 * arm} ${-h + 38}" stroke="${wood}" stroke-width="13"/>
    <g transform="translate(${136 * arm} 0)">${lamps.map((c, k) => lantern(-h + 110 + k * 138, c)).join('')}</g></g>`;
}

/** A coconut palm leaning over the water. */
export function palm({
  x,
  y,
  h = 560,
  lean = 150,
  scale = 1,
  trunk = '#6b4a34',
  leaf = '#2f8a4e',
  light = '#7fcf5a',
  dark = '#1c5a3c',
}) {
  const top = [lean, -h];
  const frond = (deg, len, c, sag) => {
    const a = (deg / 180) * Math.PI;
    const ex = Math.cos(a) * len;
    const ey = -Math.sin(a) * len + sag;
    const mx = Math.cos(a) * len * 0.55;
    const my = -Math.sin(a) * len * 0.75 - 30;
    let d = '';
    for (let k = 1; k <= 26; k++) {
      const t = k / 26;
      const px = 2 * (1 - t) * t * mx + t * t * ex;
      const py = 2 * (1 - t) * t * my + t * t * ey;
      const l = 78 * Math.sin(Math.PI * (0.12 + t * 0.82));
      const s = Math.sign(ex || 1);
      d += `M${px} ${py} q${s * 10} ${l * 0.4} ${s * 22 + 4} ${l} q${-s * 16} ${-l * 0.35} ${-s * 34} ${-l * 0.86} Z `;
      d += `M${px} ${py} q${s * 20} ${-l * 0.18} ${s * 44} ${l * 0.12} q${-s * 26} 2 ${-s * 52} ${-l * 0.06} Z `;
    }
    return `<path d="M0 0 Q${mx} ${my} ${ex} ${ey}" fill="none" stroke="${c}" stroke-width="7"/><path d="${d}" fill="${c}"/>`;
  };
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M-24 6 Q${lean * 0.15} ${-h * 0.5} ${top[0] - 9} ${top[1]} H${top[0] + 10} Q${lean * 0.3 + 12} ${-h * 0.5} 26 6 Z" fill="${trunk}"/>
    <path d="${Array.from({ length: 15 }, (_, k) => {
      const t = k / 15;
      const cx = 2 * (1 - t) * t * lean * 0.2 + t * t * lean;
      return `M${cx - 20 + t * 10} ${-h * t} q18 10 ${40 - t * 20} 0`;
    }).join(' ')}" stroke="#2e1c14" stroke-width="4" fill="none" opacity="0.5"/>
    <g transform="translate(${top[0]} ${top[1]})">${frond(200, 300, dark, 150)}${frond(-20, 300, dark, 150)}${frond(110, 250, dark, 60)}${frond(170, 330, leaf, 90)}${frond(10, 330, leaf, 90)}${frond(140, 300, leaf, 40)}${frond(42, 300, light, 50)}${frond(76, 250, leaf, 40)}
      <circle cx="-16" cy="18" r="19" fill="#8a6a2c"/><circle cx="16" cy="22" r="19" fill="#6e5322"/><circle cx="0" cy="34" r="18" fill="#9c7a36"/></g></g>`;
}

/** A blossoming branch reaching from (x, y): dark wood with clusters of flowers and buds. */
export function blossoms({
  x,
  y,
  rnd,
  scale = 1,
  flip = 1,
  wood = '#3a2226',
  colours = ['#ff8fb4', '#ffb7cf', '#ff6f9d', '#ffd9e4'],
  heart = '#ffe27a',
}) {
  const twigs = [];
  const flowers = [];
  const grow = (px, py, a, len, w, depth) => {
    const bend = (rnd() - 0.5) * 0.7;
    const ex = px + Math.cos(a + bend) * len;
    const ey = py + Math.sin(a + bend) * len;
    twigs.push(
      `<path d="M${px.toFixed(1)} ${py.toFixed(1)} Q${(px + Math.cos(a) * len * 0.5).toFixed(1)} ${(py + Math.sin(a) * len * 0.5).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="${wood}" stroke-width="${w.toFixed(1)}" fill="none" stroke-linecap="round"/>`,
    );
    const many = depth < 3 ? 7 : 2;
    for (let k = 0; k < many; k++) {
      const t = rnd();
      flowers.push([
        px + (ex - px) * t + (rnd() - 0.5) * 42,
        py + (ey - py) * t + (rnd() - 0.5) * 42,
        9 + rnd() * 13,
      ]);
    }
    if (depth === 0) return;
    grow(ex, ey, a + bend * 0.5 + 0.12, len * 0.8, w * 0.68, depth - 1);
    grow(ex, ey, a + (rnd() > 0.5 ? 1 : -1) * (0.5 + rnd() * 0.4), len * 0.66, w * 0.5, depth - 1);
    if (rnd() > 0.45)
      grow(
        (px + ex) / 2,
        (py + ey) / 2,
        a + (rnd() > 0.5 ? 0.9 : -0.9),
        len * 0.5,
        w * 0.42,
        Math.max(0, depth - 2),
      );
  };
  grow(0, 0, 0.32, 210, 30, 5);
  const flower = ([fx, fy, r]) => {
    const c = colours[Math.floor(rnd() * colours.length)];
    const turn = rnd() * 72;
    const petals = [0, 72, 144, 216, 288]
      .map(
        (d) =>
          `<ellipse cx="0" cy="${-r * 0.62}" rx="${r * 0.5}" ry="${r * 0.62}" transform="rotate(${d})"/>`,
      )
      .join('');
    return `<g transform="translate(${fx.toFixed(1)} ${fy.toFixed(1)}) rotate(${turn.toFixed(0)})" fill="${c}">${petals}<circle r="${r * 0.26}" fill="${heart}"/></g>`;
  };
  return `<g transform="translate(${x} ${y}) scale(${scale * flip} ${scale})">${twigs.join('')}${flowers.map(flower).join('')}</g>`;
}

/** Paper lanterns on a sagging string from (x0, y0) to (x1, y1). */
export function lanternString({
  x0,
  y0,
  x1,
  y1,
  sag = 70,
  count = 6,
  colours,
  core = '#fff2b8',
  scale = 1,
  wire = '#2a1a22',
}) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 + sag * 2;
  let out = `<path d="M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}" fill="none" stroke="${wire}" stroke-width="${4 * scale}"/>`;
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) / count;
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1;
    const c = colours[k % colours.length];
    out += `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M0 0 V14" stroke="${wire}" stroke-width="4"/><path d="M-12 14 H12 L30 34 Q36 48 30 62 L12 82 H-12 L-30 62 Q-36 48 -30 34 Z" fill="${c}"/><ellipse cx="0" cy="48" rx="15" ry="25" fill="${core}" opacity="0.75"/><path d="M-6 82 V108 M0 82 V114 M6 82 V106" stroke="${c}" stroke-width="4"/></g>`;
  }
  return out;
}

export function gulls(list, colour) {
  return list
    .map(
      ([x, y, s]) =>
        `<path transform="translate(${x} ${y}) scale(${s})" d="M-30 -8 Q-14 -20 0 0 Q14 -20 30 -8 Q14 -12 0 7 Q-14 -12 -30 -8 Z" fill="${colour}"/>`,
    )
    .join('');
}

/** A tiled hall with upturned eaves, `w` wide, of one or more `floors`, its windows lit. */
export function hall({ w = 200, h = 80, floors = 1, wall, dark, roof, edge, lamp }) {
  let out = '';
  let y = 6;
  for (let k = 0; k < floors; k++) {
    const half = (w / 2) * 0.8 ** k;
    const tall = h * 0.86 ** k;
    const n = Math.max(2, Math.round(half / 24));
    const gap = (half * 2) / n;
    out += `<path d="M${-half} ${y} V${y - tall} H${half} V${y} Z" fill="${wall}"/><path d="M${half * 0.3} ${y} V${y - tall} H${half} V${y} Z" fill="${dark}" opacity="0.45"/>`;
    for (let i = 0; i < n; i++) {
      const x = -half + gap * (i + 0.5);
      out += `<path d="M${x - gap * 0.3} ${y - tall * 0.2} v${-tall * 0.5} h${gap * 0.6} v${tall * 0.5} Z" fill="${lamp}"/><path d="M${x} ${y - tall * 0.2} v${-tall * 0.5} M${x - gap * 0.3} ${y - tall * 0.45} h${gap * 0.6}" stroke="${dark}" stroke-width="3"/>`;
    }
    y -= tall;
    const e = half + 34;
    const up = 42 * 0.92 ** k;
    out += `<path d="M${-e - 10} ${y - 16} Q${-half} ${y - 2} ${-half * 0.66} ${y - up} H${half * 0.66} Q${half} ${y - 2} ${e + 10} ${y - 16} Q${half + 14} ${y + 12} ${half * 0.86} ${y + 9} H${-half * 0.86} Q${-half - 14} ${y + 12} ${-e - 10} ${y - 16} Z" fill="${roof}"/>
      <path d="M${-half * 0.72} ${y - up} H${half * 0.72}" stroke="${edge}" stroke-width="6" stroke-linecap="round"/><path d="M${-e - 6} ${y - 14} Q${-half - 8} ${y + 8} ${-half * 0.86} ${y + 5} H${half * 0.86} Q${half + 8} ${y + 8} ${e + 6} ${y - 14}" fill="none" stroke="${edge}" stroke-width="3.5"/>
      ${[-1, 1].map((s) => `<path d="M${s * (half + 14)} ${y + 6} v10" stroke="${dark}" stroke-width="3"/><ellipse cx="${s * (half + 14)}" cy="${y + 25}" rx="8" ry="10" fill="#ff9a3c"/><ellipse cx="${s * (half + 14)}" cy="${y + 25}" rx="4" ry="7" fill="#ffe6a0"/>`).join('')}`;
    y -= up - 4;
  }
  return out;
}

/** A humpbacked stone bridge, `w` long, with a round arch and lamps on its parapet. */
export function bridge({ w = 300, h = 90, stone, light, lamp }) {
  const half = w / 2;
  const r = h * 0.7;
  const at = (t) => [-half + w * t, -14 - Math.sin(Math.PI * t) ** 1.2 * h];
  const line = (lift) =>
    Array.from({ length: 21 }, (_, k) => at(k / 20))
      .map(([x, y]) => `${x.toFixed(1)} ${(y - lift).toFixed(1)}`)
      .join('L');
  const posts = Array.from({ length: 11 }, (_, k) => at((k + 0.5) / 11));
  return `<path fill-rule="evenodd" d="M${-half} 6L${line(0)}L${half} 6Z M${-r} 7 V0 A${r} ${r * 0.94} 0 0 1 ${r} 0 V7 Z" fill="${stone}"/>
    <path d="M${-r - 5} 4 V0 A${r + 5} ${r} 0 0 1 ${r + 5} 0 V4" fill="none" stroke="${light}" stroke-width="5" opacity="0.8"/>
    <path d="M${line(2)}" fill="none" stroke="${light}" stroke-width="5"/><path d="M${line(16)}" fill="none" stroke="${stone}" stroke-width="5"/>
    <path d="${posts.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)} v-20`).join('')}" stroke="${stone}" stroke-width="6"/>
    ${posts
      .filter((_, k) => k % 3 === 1)
      .map(
        ([x, y]) =>
          `<circle cx="${x.toFixed(1)}" cy="${(y - 26).toFixed(1)}" r="6" fill="${lamp}"/>`,
      )
      .join('')}`;
}

/** Paper lanterns let go into the sky: `[x, y, size]` each. */
export function skyLanterns(list) {
  return list
    .map(
      ([x, y, s]) =>
        `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s.toFixed(2)}) rotate(${(((x * 7) % 13) - 6).toFixed(0)})"><path d="M-22 -30 Q0 -44 22 -30 L25 6 L15 28 H-15 L-25 6 Z" fill="#f08a34"/><path d="M-15 -24 Q0 -34 15 -24 L17 6 L10 26 H-10 L-17 6 Z" fill="#ffd488"/><ellipse cx="0" cy="26" rx="14" ry="4" fill="#fff3c4"/></g>`,
    )
    .join('');
}

/** A glass tower lit from inside, standing on y = 0, with an optional bracing and a sign. */
export function tower({ x, w, h, rnd, glass, lit, brace, sign, edge }) {
  const rows = Math.floor((h - 26) / 13);
  let bands = '';
  for (let k = 0; k < rows; k++) {
    let at = 7;
    while (at < w - 12) {
      const len = Math.min(w - 7 - at, 8 + rnd() * w * 0.4);
      if (rnd() > 0.42)
        bands += `<path d="M${(x + at).toFixed(1)} ${-h + 18 + k * 13} h${len.toFixed(1)} v5 h${(-len).toFixed(1)} Z" opacity="${(0.25 + rnd() * 0.75).toFixed(2)}"/>`;
      at += len + 4 + rnd() * 12;
    }
  }
  return `<path d="M${x} 6 V${-h} H${x + w} V6 Z" fill="${glass}"/><g fill="${lit}">${bands}</g>
    ${brace ? `<path d="M${x} ${-h * 0.98} L${x + w} ${-h * 0.52} L${x} ${-h * 0.06} M${x + w} ${-h * 0.98} L${x} ${-h * 0.52} L${x + w} ${-h * 0.06}" stroke="${glass}" stroke-width="7" fill="none"/>` : ''}
    <path d="M${x + 1.5} 0 V${-h + 1.5} H${x + w - 1.5} V0" fill="none" stroke="${edge}" stroke-width="3" opacity="0.7"/><path d="M${x + w * 0.5} ${-h} v-34" stroke="${glass}" stroke-width="4"/>
    ${sign ? `<path d="M${x + w * 0.12} ${-h + 16} h${w * 0.36} v44 h${-w * 0.36} Z" fill="#1a1022" stroke="${sign}" stroke-width="5"/><path d="M${x + w * 0.2} ${-h + 32} h${w * 0.2} M${x + w * 0.2} ${-h + 45} h${w * 0.13}" stroke="${sign}" stroke-width="5"/>` : ''}`;
}
