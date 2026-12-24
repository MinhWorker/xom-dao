// The anime-style avatars, drawn as SVG on a 1024 px canvas whose disc has radius 400
// (`node scripts/avatars.mjs anime` writes them). A face is shared parts (skin, eyes, mouth) under
// hair built of locks: each lock sweeps from the crown over its base to a tip, with a shaded side,
// a strand line and a streak of light, so a hairstyle is only a list of locks.

const C = 512;
const DISC = 400;
const CROWN = [C, 236];

const n = (v) => Math.round(v * 10) / 10;
const pt = ([x, y]) => `${n(x)} ${n(y)}`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * One lock: `x`, `y` the middle of its base on the head, `w` its width there, `tip` where it ends and
 * `bend` how far its belly swings sideways.
 */
function lock({ x, y = 400, w, tip, bend = 0, crown = CROWN }) {
  const over = (p) => [
    [crown[0] + (p[0] - crown[0]) * 0.62, crown[1] - 4],
    [p[0] + (p[0] - crown[0]) * 0.05, p[1] - (p[1] - crown[1]) * 0.52],
  ];
  /** The curve from the crown over the base point `x + k * w` down to the tip. */
  const line = (k) => {
    const base = [x + k * w, y];
    const [c1, c2] = over(base);
    const d1 = [base[0] + (base[0] - c2[0]) * 0.8 + bend * 0.7, y + (tip[1] - y) * 0.4];
    const d2 = [mix(base, tip, 0.72)[0] + bend + k * w * 0.12, y + (tip[1] - y) * 0.72];
    return { base, c1, c2, d1, d2 };
  };
  const go = ({ base, c1, c2, d1, d2 }) =>
    `C${pt(c1)} ${pt(c2)} ${pt(base)} C${pt(d1)} ${pt(d2)} ${pt(tip)}`;
  const back = ({ base, c1, c2, d1, d2 }) =>
    `C${pt(d2)} ${pt(d1)} ${pt(base)} C${pt(c2)} ${pt(c1)} ${pt(crown)}`;
  // Light comes from the crown, so a lock's outer side is the shaded one; the shade starts halfway up.
  const out = x < crown[0] ? -1 : 1;
  const [l, r, o, m] = [line(-0.5), line(0.5), line(0.5 * out), line(0.12 * out)];
  const high = mix(mix(o.c1, o.c2, 0.75), o.base, 0.45);
  const shape = `M${pt(crown)} ${go(l)} ${back(r)} Z`;
  const shade = `M${pt(high)} Q${pt(mix(o.c2, o.base, 0.6))} ${pt(o.base)} C${pt(o.d1)} ${pt(o.d2)} ${pt(tip)} C${pt(m.d2)} ${pt(m.d1)} ${pt(m.base)} Q${pt(mix(m.c2, m.base, 0.6))} ${pt(high)} Z`;
  const edge = `M${pt(high)} Q${pt(mix(o.c2, o.base, 0.6))} ${pt(o.base)} C${pt(o.d1)} ${pt(o.d2)} ${pt(tip)}`;
  return { shape, shade, edge };
}

/** The ring of light over the bangs: a band that follows the skull, its lower edge torn into points. */
function shine(list, y = 344) {
  const at = (x) => y - Math.sqrt(Math.max(0, 1 - ((x - C) / 262) ** 2)) * 46 + 46;
  const lean = (x) => (x - C) * 0.1;
  const teeth = [0.35, 1, 0.5, 0.8, 0.25, 0.95, 0.6, 0.4, 0.85];
  return list
    .map(([x0, x1]) => {
      const steps = Math.max(4, Math.round((x1 - x0) / 13));
      const top = [];
      const low = [];
      for (let i = 0; i <= steps; i++) {
        const x = x0 + ((x1 - x0) * i) / steps;
        const ends = Math.sin((Math.PI * i) / steps) ** 0.6;
        top.push([x - lean(x) * 0.5, at(x) - 9 * ends * (i % 2 ? 0.5 : 1.5)]);
        low.push([x + lean(x) * 0.5, at(x) + (i % 2 ? 46 * teeth[i % 9] + 8 : 5) * ends]);
      }
      return `M${[...top, ...low.reverse()].map(pt).join(' L')} Z`;
    })
    .join(' ');
}

/** A free lock from `a` to `b` tapering to its tip, for hair that does not start at the crown. */
function strand({ from, to, w, bend = 0, end = 0 }) {
  const d = [to[0] - from[0], to[1] - from[1]];
  const len = Math.hypot(...d) || 1;
  const nrm = [-d[1] / len, d[0] / len];
  const off = (p, k) => [p[0] + nrm[0] * k, p[1] + nrm[1] * k];
  const m1 = off(mix(from, to, 0.35), bend);
  const m2 = off(mix(from, to, 0.75), bend + end);
  const h = w / 2;
  const shape = `M${pt(off(from, h))} C${pt(off(m1, h * 1.25))} ${pt(off(m2, h * 0.9))} ${pt(to)} C${pt(off(m2, -h * 0.7))} ${pt(off(m1, -h * 1.15))} ${pt(off(from, -h))} Z`;
  const shade = `M${pt(off(from, -h * 0.2))} C${pt(off(m1, -h * 0.1))} ${pt(off(m2, 0))} ${pt(to)} C${pt(off(m2, -h * 0.7))} ${pt(off(m1, -h * 1.15))} ${pt(off(from, -h))} Z`;
  const edge = `M${pt(off(from, h * 0.3))} C${pt(off(m1, h * 0.4))} ${pt(off(m2, h * 0.3))} ${pt(to)}`;
  return { shape, shade, edge };
}

/** Draws locks as one mass: the outline shows only around it, then its shaded sides, lines and light. */
function hairMass(
  locks,
  hair,
  light = [
    [322, 470],
    [560, 676],
  ],
) {
  const all = locks.map((l) => l.shape).join(' ');
  return `
    <path d="${all}" fill="${hair.line}" stroke="${hair.line}" stroke-width="15" stroke-linejoin="round"/>
    ${locks
      .map(
        (l) => `<path d="${l.shape}" fill="url(#hair)"/>
      <path d="${l.shade}" fill="${hair.shade}" opacity="0.6"/>
      <path d="${l.edge}" fill="none" stroke="${hair.line}" stroke-width="4.5" stroke-linecap="round" opacity="0.8"/>`,
      )
      .join('')}
    <path d="${shine(light)}" fill="${hair.light}" opacity="0.8" stroke="${hair.light}" stroke-width="3" stroke-linejoin="round"/>`;
}

/** Hair behind the head, in the darker tone. */
function backMass(shapes, hair) {
  const d = shapes.map((s) => (typeof s === 'string' ? s : s.shape)).join(' ');
  return `<path d="${d}" fill="${hair.back}" stroke="${hair.line}" stroke-width="15" stroke-linejoin="round"/>
    <path d="${d}" fill="${hair.back}"/>
    ${shapes
      .map((s) =>
        typeof s === 'string'
          ? ''
          : `<path d="${s.shape}" fill="${hair.fill}" opacity="0.55"/><path d="${s.shade}" fill="${hair.back}"/><path d="${s.edge}" fill="none" stroke="${hair.line}" stroke-width="4" opacity="0.6"/>`,
      )
      .join('')}`;
}

const SKIN = {
  fair: { base: '#ffe6d6', shade: '#f4b9a4', line: '#7a3b34', blush: '#ff8f86' },
  warm: { base: '#ffdcbf', shade: '#eda782', line: '#70392a', blush: '#f98a6c' },
  tan: { base: '#f3c39a', shade: '#d58f66', line: '#5d2f20', blush: '#e8735a' },
};

const FACE =
  'M312 420 C305 520 308 588 322 632 C342 694 436 770 494 789 Q512 795 530 789 C588 770 682 694 702 632 C716 588 719 520 712 420 C690 300 334 300 312 420 Z';

/** An eye centred on (0,0), drawn for the left side; the right one is its mirror with the light put back. */
function eye(id, side, look) {
  const { iris, deep, glow, line = '#2a1a22', lid = 1, narrow = 0, lash = 0, slit = false } = look;
  const top = -62 * lid + narrow * 20;
  const bottom = 58 - narrow * 16;
  const white = `M-60 6 C-54 ${top + 14} -22 ${top} 4 ${top} C34 ${top + 2} 54 ${top + 26} 57 2 C50 ${bottom - 12} 26 ${bottom} -2 ${bottom} C-32 ${bottom} -52 ${bottom - 20} -60 6 Z`;
  const flip = side < 0 ? 1 : -1;
  const girl = lash
    ? `<path d="M-60 0 L-84 -14 L-66 -12 L-80 -34 L-54 -22 Z" fill="${line}"/>`
    : `<path d="M-62 4 L-76 -2 L-58 -16 Z" fill="${line}"/>`;
  return `<g transform="scale(${flip} 1)">
    <clipPath id="${id}"><path d="${white}"/></clipPath>
    <path d="${white}" fill="#fffdfb"/>
    <g clip-path="url(#${id})">
      <ellipse cx="3" cy="2" rx="43" ry="58" fill="${deep}"/>
      <ellipse cx="3" cy="6" rx="37" ry="51" fill="${iris}"/>
      <path d="M-40 4 A43 58 0 0 1 46 4 C30 -10 -24 -10 -40 4 Z" fill="${deep}" opacity="0.75"/>
      <ellipse cx="3" cy="38" rx="26" ry="17" fill="${glow}" opacity="0.95"/>
      ${slit ? `<ellipse cx="3" cy="4" rx="7" ry="36" fill="#1a0f16"/>` : `<ellipse cx="3" cy="3" rx="16" ry="23" fill="#1a0f16"/>`}
      <path d="M-70 ${top - 10} H70 V${top + 30} C30 ${top + 14} -20 ${top + 16} -70 ${top + 44} Z" fill="#6b4a6a" opacity="0.32"/>
      <g transform="scale(${flip} 1)">
        <ellipse cx="${flip * 3 - 17}" cy="-22" rx="15" ry="18" fill="#fff"/>
        <circle cx="${flip * 3 + 17}" cy="25" r="8" fill="#fff" opacity="0.95"/>
      </g>
    </g>
    <path d="M-66 10 C-58 ${top + 6} -26 ${top - 14} 4 ${top - 14} C38 ${top - 12} 58 ${top + 18} 62 6 C52 ${top + 34} 32 ${top + 9} 4 ${top + 7} C-22 ${top + 6} -46 ${top + 26} -66 10 Z" fill="${line}"/>
    ${girl}
    <path d="M-34 ${bottom - 2} Q0 ${bottom + 10} 34 ${bottom - 6}" fill="none" stroke="${line}" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
    <path d="M-48 ${top - 16} Q0 ${top - 42} 48 ${top - 12}" fill="none" stroke="${line}" stroke-width="4.5" stroke-linecap="round" opacity="0.5"/>
  </g>`;
}

/** A shut eye: `happy` curves up, `wink` too with lashes, `calm` curves down. */
function shutEye(kind, line = '#2a1a22') {
  const d = kind === 'calm' ? 'M-56 -4 Q0 46 56 -4' : 'M-58 22 Q0 -46 58 22';
  return `<path d="${d}" fill="none" stroke="${line}" stroke-width="13" stroke-linecap="round"/>
    ${kind === 'happy' ? '' : `<path d="M-56 ${kind === 'calm' ? -2 : 20} l-20 ${kind === 'calm' ? -8 : 2} M-44 ${kind === 'calm' ? 14 : 4} l-20 6" stroke="${line}" stroke-width="7" stroke-linecap="round"/>`}`;
}

const MOUTHS = {
  smile: (k) =>
    `<path d="M470 702 Q512 730 554 702" fill="none" stroke="${k.line}" stroke-width="7" stroke-linecap="round"/>`,
  soft: (k) =>
    `<path d="M486 706 Q512 720 538 706" fill="none" stroke="${k.line}" stroke-width="7" stroke-linecap="round"/>`,
  smirk: (k) =>
    `<path d="M476 712 Q520 722 556 696 l7 -8" fill="none" stroke="${k.line}" stroke-width="7" stroke-linecap="round"/>`,
  flat: (k) =>
    `<path d="M484 710 Q512 704 540 710" fill="none" stroke="${k.line}" stroke-width="7" stroke-linecap="round"/>`,
  open: (
    k,
  ) => `<path d="M456 686 Q512 704 568 686 C566 736 542 758 512 758 C482 758 458 736 456 686 Z" fill="#9c2f3d" stroke="${k.line}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M464 692 Q512 706 560 692 L557 706 Q512 718 467 706 Z" fill="#fff"/>
    <path d="M482 744 Q512 718 542 744 Q512 762 482 744 Z" fill="#f58a8f"/>`,
  fang: (
    k,
  ) => `<path d="M462 690 Q512 706 562 690 C556 730 538 746 512 746 C486 746 468 730 462 690 Z" fill="#9c2f3d" stroke="${k.line}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M536 700 l12 -4 l-4 22 Z" fill="#fff"/>
    <path d="M488 736 Q512 716 536 736 Q512 750 488 736 Z" fill="#f58a8f"/>`,
  cat: (k) =>
    `<path d="M470 698 Q490 724 512 700 Q534 724 554 698" fill="none" stroke="${k.line}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
};

function face(id, { skin, eyes, mouth, brows, ears = true, marks = '' }) {
  const k = SKIN[skin];
  const browLine = brows.color;
  const [inner, outer] = brows.set ?? [0, 0];
  const brow = `M-62 ${outer + 6} Q-14 ${-24 + (outer + inner) / 2} 50 ${inner} Q-10 ${-10 + (outer + inner) / 2} -62 ${outer + 6} Z`;
  const one = (side) => {
    const shut = eyes.shut === 'both' || eyes.shut === (side < 0 ? 'left' : 'right');
    const kind = eyes.shut === 'both' ? (eyes.kind ?? 'happy') : 'wink';
    return `<g transform="translate(${C + side * 104} 588)">${
      shut
        ? `<g transform="scale(${-side} 1)">${shutEye(kind)}</g>`
        : eye(`${id}-eye${side}`, side, { ...eyes, ...(side < 0 ? eyes.left : eyes.right) })
    }</g>`;
  };
  const browOf = (side) =>
    `<g transform="translate(${C + side * 104} 492) scale(${-side} 1)"><path d="${brow}" fill="${browLine}" stroke="${browLine}" stroke-width="7" stroke-linejoin="round"/></g>`;
  const ear = (side) =>
    `<g transform="translate(${C} 0) scale(${side} 1)"><path d="M194 556 C232 520 256 548 246 596 C238 642 212 664 188 650 Z" fill="${k.base}" stroke="${k.line}" stroke-width="8"/><path d="M206 584 C226 566 236 580 230 604 C226 622 214 632 204 630 Z" fill="${k.shade}"/></g>`;
  return {
    head: `${ears ? ear(-1) + ear(1) : ''}
      <path d="${FACE}" fill="${k.base}" stroke="${k.line}" stroke-width="9"/>
      <clipPath id="${id}-face"><path d="${FACE}"/></clipPath>
      <g clip-path="url(#${id}-face)">
        <path d="M712 470 C716 600 700 660 640 716 C600 750 560 776 512 800 H760 V470 Z" fill="${k.shade}" opacity="0.38"/>
        <radialGradient id="blush"><stop offset="0.2" stop-color="${k.blush}" stop-opacity="0.6"/><stop offset="1" stop-color="${k.blush}" stop-opacity="0"/></radialGradient>
        <ellipse cx="372" cy="668" rx="70" ry="36" fill="url(#blush)"/>
        <ellipse cx="652" cy="668" rx="70" ry="36" fill="url(#blush)"/>
        <path d="M352 676 l10 -18 M372 678 l10 -18 M632 678 l10 -18 M652 676 l10 -18" stroke="${k.blush}" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
      </g>`,
    features: `${one(-1)}${one(1)}
      <path d="M508 652 q10 6 2 13" fill="none" stroke="${k.line}" stroke-width="6" stroke-linecap="round" opacity="0.75"/>
      ${MOUTHS[mouth] ? MOUTHS[mouth](k) : ''}${marks}`,
    brows: browOf(-1) + browOf(1),
    neck: `<path d="M436 720 V850 L370 900 V1024 H654 V900 L588 850 V720 Z" fill="${k.base}" stroke="${k.line}" stroke-width="8"/>
      <path d="M436 742 Q512 816 588 742 V800 Q520 872 436 806 Z" fill="${k.shade}" opacity="0.75"/>`,
  };
}

const line = '#1d1a2b';
const cloth = (d, fill, extra = '') =>
  `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="9" stroke-linejoin="round" ${extra}/>`;
const dark = (d, alpha = 0.22) => `<path d="${d}" fill="#150f2c" opacity="${alpha}"/>`;
const SHOULDERS =
  'M150 1024 C160 910 250 868 400 838 L512 880 L624 838 C774 868 864 910 874 1024 Z';

/** Clothes over the neck, each in two or three colours. */
const OUTFITS = {
  scarf: ({ coat, main, trim }) => `${cloth(SHOULDERS, coat)}
    ${dark('M624 838 C774 868 864 910 874 1024 H700 C720 940 690 880 624 838 Z')}
    ${cloth('M392 792 C440 846 584 846 632 792 C672 820 676 872 640 898 C570 940 454 940 384 898 C348 872 352 820 392 792 Z', main)}
    ${dark('M384 880 C454 916 570 916 646 872 C650 884 646 892 640 898 C570 940 454 940 384 898 Z', 0.28)}
    <path d="M420 838 Q500 880 604 846 M404 868 Q470 900 540 902" fill="none" stroke="${line}" stroke-width="5" stroke-linecap="round" opacity="0.5"/>
    ${cloth('M604 888 C660 880 700 910 716 960 C690 962 676 956 660 944 C664 966 660 984 650 1004 C620 976 600 940 604 888 Z', main)}
    <circle cx="626" cy="892" r="22" fill="${trim}" stroke="${line}" stroke-width="8"/>`,
  hoodie: ({
    main,
    inner,
    cord,
  }) => `${cloth('M330 1024 C300 900 352 800 420 786 H604 C672 800 724 900 694 1024 Z', inner)}
    ${cloth('M130 1024 C150 910 260 862 360 838 C366 786 402 760 430 762 C404 812 440 872 512 912 C584 872 620 812 594 762 C622 760 658 786 664 838 C764 862 874 910 894 1024 Z', main)}
    ${dark('M664 838 C764 862 874 910 894 1024 H720 C736 940 712 880 664 838 Z')}
    <path d="M462 890 V970 M562 890 V970" stroke="${cord}" stroke-width="10" stroke-linecap="round"/>`,
  kimono: ({ main, trim, inner }) => `${cloth(SHOULDERS, main)}
    ${dark('M624 838 C774 868 864 910 874 1024 H700 C720 940 690 880 624 838 Z')}
    ${cloth('M414 806 L520 1024 H700 L650 850 L610 806 L512 960 Z', inner)}
    ${cloth('M610 800 L652 830 L560 1024 H440 Z', trim)}
    ${cloth('M414 800 L372 830 L486 1024 H604 Z', trim)}`,
  sailor: ({ main, collar, bow }) => `${cloth(SHOULDERS, main)}
    ${cloth('M404 802 L300 868 L330 960 L512 1000 L694 960 L724 868 L620 802 L512 940 Z', collar)}
    <path d="M326 884 L350 940 L512 976 L674 940 L698 884" fill="none" stroke="#fff" stroke-width="8" opacity="0.9"/>
    ${cloth('M512 930 C470 890 420 896 410 930 C420 968 470 966 512 940 C554 966 604 968 614 930 C604 896 554 890 512 930 Z', bow)}`,
  robe: ({ main, trim, gem }) => `${cloth(SHOULDERS, main)}
    ${dark('M624 838 C774 868 864 910 874 1024 H700 C720 940 690 880 624 838 Z')}
    ${cloth('M396 790 C350 806 322 850 330 900 L512 980 L694 900 C702 850 674 806 628 790 L512 900 Z', trim)}
    <path d="M512 886 L542 924 L512 966 L482 924 Z" fill="${gem}" stroke="${line}" stroke-width="8"/><path d="M512 900 L526 922 L512 930 Z" fill="#fff" opacity="0.8"/>`,
  mask: ({ main, trim }) => `${cloth(SHOULDERS, main)}
    ${dark('M624 838 C774 868 864 910 874 1024 H700 C720 940 690 880 624 838 Z')}
    ${cloth('M412 796 L340 850 L420 1024 H512 L512 930 Z M612 796 L684 850 L604 1024 H512 L512 930 Z', trim)}`,
  aoDai: ({ main, trim }) => `${cloth(SHOULDERS, main)}
    ${dark('M624 838 C774 868 864 910 874 1024 H700 C720 940 690 880 624 838 Z', 0.14)}
    ${cloth('M428 776 C470 812 554 812 596 776 L604 856 C560 892 464 892 420 856 Z', main)}
    <path d="M424 834 C470 872 554 872 602 834" fill="none" stroke="${trim}" stroke-width="10"/>
    <path d="M540 880 C600 900 660 930 700 1010" fill="none" stroke="${trim}" stroke-width="9"/>`,
  suit: ({ main, trim, glow }) => `${cloth(SHOULDERS, main)}
    ${dark('M624 838 C774 868 864 910 874 1024 H700 C720 940 690 880 624 838 Z')}
    ${cloth('M414 780 C460 812 564 812 610 780 L640 850 C580 900 444 900 384 850 Z', trim)}
    <path d="M300 900 L400 960 V1024 M724 900 L624 960 V1024" fill="none" stroke="${glow}" stroke-width="10" stroke-linecap="round"/>
    <circle cx="512" cy="852" r="14" fill="${glow}"/>`,
  uniform: ({
    main,
    trim,
    shirt,
  }) => `${cloth('M400 800 L512 940 L624 800 L660 1024 H364 Z', shirt)}
    ${cloth('M150 1024 C160 910 250 868 396 826 L380 880 L470 1024 Z M874 1024 C864 910 774 868 628 826 L644 880 L554 1024 Z', main)}
    ${cloth('M396 806 L352 852 L470 1024 L500 1000 Z M628 806 L672 852 L554 1024 L524 1000 Z', trim)}
    ${dark('M672 852 C774 868 864 910 874 1024 H740 C750 950 720 890 672 852 Z')}
    ${cloth('M496 908 h32 l12 26 -28 90 -28 -90 Z', trim)}`,
};

/** What fills the disc behind the head. */
const BACKDROPS = {
  rays: (a) =>
    Array.from({ length: 18 }, (_, i) => {
      const t = (i / 18) * Math.PI * 2;
      const p = (r, d) => pt([C + Math.cos(t + d) * r, 480 + Math.sin(t + d) * r]);
      return `<path d="M${p(120, 0)} L${p(620, -0.07)} L${p(620, 0.07)} Z" fill="${a}" opacity="0.5"/>`;
    }).join(''),
  dots: (a) =>
    Array.from({ length: 110 }, (_, i) => {
      const x = 120 + (i % 11) * 80 + (Math.floor(i / 11) % 2) * 40;
      const y = 110 + Math.floor(i / 11) * 60;
      return `<circle cx="${x}" cy="${y}" r="${n(17 - Math.floor(i / 11) * 1.5)}" fill="${a}" opacity="0.5"/>`;
    }).join(''),
  stars: (a) =>
    [
      [190, 330, 26],
      [270, 210, 18],
      [800, 250, 28],
      [850, 420, 18],
      [160, 520, 16],
      [700, 160, 16],
      [868, 580, 22],
      [360, 150, 14],
    ]
      .map(
        ([x, y, r]) =>
          `<path transform="translate(${x} ${y})" d="M0 ${-r} Q${r * 0.16} ${-r * 0.16} ${r} 0 Q${r * 0.16} ${r * 0.16} 0 ${r} Q${-r * 0.16} ${r * 0.16} ${-r} 0 Q${-r * 0.16} ${-r * 0.16} 0 ${-r} Z" fill="${a}"/>`,
      )
      .join(''),
  petals: (a) =>
    [
      [200, 300, 20],
      [290, 190, 80],
      [800, 280, 140],
      [860, 470, 40],
      [160, 480, 200],
      [720, 170, 10],
      [170, 650, 120],
      [850, 660, 300],
    ]
      .map(
        ([x, y, r]) =>
          `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 -30 C24 -20 22 16 0 28 C-22 16 -24 -20 0 -30 Z" fill="${a}" opacity="0.9"/>`,
      )
      .join(''),
  moon: (a) =>
    `<circle cx="690" cy="300" r="150" fill="${a}" opacity="0.9"/><circle cx="690" cy="300" r="190" fill="${a}" opacity="0.22"/>`,
  sea: (a) =>
    [430, 520, 610, 700]
      .map(
        (y, i) =>
          `<path d="M80 ${y} ${Array.from({ length: 11 }, (_, k) => `q40 ${k % 2 ? 26 : -26} 80 0`).join(' ')}" fill="none" stroke="${a}" stroke-width="${12 + i * 3}" opacity="0.5"/>`,
      )
      .join(''),
};

const HAIR = {
  black: { fill: '#2f2b40', shade: '#1b182a', back: '#1d1a2b', line: '#0f0d18', light: '#7f86b8' },
  brown: { fill: '#6d4230', shade: '#46271f', back: '#43261f', line: '#24120f', light: '#d59a6a' },
  silver: { fill: '#e3e8f5', shade: '#a4aecb', back: '#929dbd', line: '#3b4260', light: '#ffffff' },
  pink: { fill: '#ff9cc4', shade: '#e0629c', back: '#cd5590', line: '#6b1f47', light: '#ffe3ef' },
  violet: { fill: '#8a63d6', shade: '#5a3aa6', back: '#50339a', line: '#25144f', light: '#d9c2ff' },
  red: { fill: '#e2453d', shade: '#a22234', back: '#8e1e31', line: '#430d1c', light: '#ffb08c' },
  blond: { fill: '#ffd56b', shade: '#e09a3a', back: '#cc8733', line: '#663510', light: '#fff6cf' },
  teal: { fill: '#3fc7c4', shade: '#1f8a99', back: '#1b7787', line: '#0b3440', light: '#c9fff4' },
  navy: { fill: '#34508f', shade: '#1f3064', back: '#1c2b59', line: '#0d1430', light: '#8fb8f5' },
};

for (const [k, tip] of Object.entries({
  black: '#4a4468',
  brown: '#94583c',
  silver: '#cfd8f0',
  pink: '#ffb6a8',
  violet: '#b07ae8',
  red: '#ff7a45',
  blond: '#ffe59a',
  teal: '#7ce8c8',
  navy: '#4f7fc4',
}))
  HAIR[k].tip = tip;

/** Bangs that several hairstyles share: `messy` spiky and short, `straight` cut above the eyes. */
const messy = (k = 0) =>
  [
    { x: 292, y: 420, w: 84, tip: [262, 652], bend: 14 },
    { x: 732, y: 420, w: 84, tip: [768, 640], bend: -14 },
    { x: 350, w: 96, tip: [296, 566 + k], bend: 12 },
    { x: 674, w: 96, tip: [722, 560 + k], bend: -8 },
    { x: 610, w: 96, tip: [668, 566 + k], bend: -10 },
    { x: 414, w: 100, tip: [366, 580 + k], bend: 16 },
    { x: 556, w: 92, tip: [604, 536 + k], bend: -12 },
    { x: 484, w: 118, tip: [452, 600 + k], bend: 26 },
  ].map((l) => lock(l));
const straight = () =>
  [
    { x: 306, y: 420, w: 80, tip: [300, 560], bend: -8 },
    { x: 718, y: 420, w: 80, tip: [724, 560], bend: 8 },
    { x: 662, w: 92, tip: [676, 528], bend: 8 },
    { x: 362, w: 92, tip: [348, 528], bend: -8 },
    { x: 596, w: 96, tip: [606, 534], bend: 6 },
    { x: 428, w: 96, tip: [418, 534], bend: -6 },
    { x: 512, w: 104, tip: [514, 540], bend: 2 },
  ].map((l) => lock(l));
const side = (x, y, len, w, out = 0) => [
  strand({ from: [C - x, y], to: [C - x + 6 - out, y + len], w, bend: 10 }),
  strand({ from: [C + x, y], to: [C + x - 6 + out, y + len], w, bend: -10 }),
];
/** Tufts standing out of the hair: where on the head (degrees, 90 is up), the tip's lean and reach, the width. */
const tufts = (list) =>
  list.map(([deg, lean, reach, w = 110]) => {
    const t = (deg / 180) * Math.PI;
    const from = [C + Math.cos(t) * 185, 430 - Math.sin(t) * 165];
    const u = ((deg + lean) / 180) * Math.PI;
    const to = [from[0] + Math.cos(u) * reach, from[1] - Math.sin(u) * reach];
    return strand({
      from,
      to,
      w,
      bend: lean > 0 ? -w * 0.42 : w * 0.42,
      end: lean > 0 ? w * 0.12 : -w * 0.12,
    });
  });
const SKULL = 'M290 580 C256 340 372 252 512 252 C652 252 768 340 734 580 Z';

/** Bangs swept over one side, for calmer boys. */
const swept = (k = 0) =>
  [
    { x: 294, y: 420, w: 80, tip: [276, 650 + k], bend: 10 },
    { x: 730, y: 420, w: 80, tip: [752, 650 + k], bend: -10 },
    { x: 676, w: 96, tip: [726, 580 + k], bend: -10 },
    { x: 620, w: 104, tip: [688, 556 + k], bend: -4 },
    { x: 356, w: 100, tip: [310, 566 + k], bend: 14 },
    { x: 556, w: 108, tip: [636, 546 + k], bend: 8 },
    { x: 418, w: 104, tip: [380, 596 + k], bend: 26 },
    { x: 488, w: 100, tip: [560, 574 + k], bend: 24 },
  ].map((l) => lock(l));
/** Bangs parted in the middle, falling to both sides. */
const parted = (k = 0) =>
  [
    { x: 296, y: 420, w: 72, tip: [276, 620], bend: 10 },
    { x: 728, y: 420, w: 72, tip: [748, 620], bend: -10 },
    { x: 346, w: 88, tip: [300, 580 + k], bend: 4 },
    { x: 678, w: 88, tip: [724, 580 + k], bend: -4 },
    { x: 404, w: 96, tip: [340, 566 + k], bend: 0 },
    { x: 620, w: 96, tip: [684, 566 + k], bend: 0 },
    { x: 570, w: 84, tip: [622, 544 + k], bend: 8 },
    { x: 454, w: 84, tip: [402, 544 + k], bend: -8 },
    { x: 512, w: 74, tip: [528, 566 + k], bend: 16 },
  ].map((l) => lock(l));

const bun = (x, y, h) => `<g transform="translate(${x} ${y})">
    <circle r="92" fill="${h.fill}" stroke="${h.line}" stroke-width="9"/>
    <path d="M-60 60 C20 70 80 20 78 -46 C104 10 84 78 20 90 C-14 94 -44 82 -60 60 Z" fill="${h.shade}" opacity="0.7"/>
    <path d="M-70 -20 C-40 -70 30 -74 62 -28 M-50 20 C-30 -30 20 -36 44 4 M-20 40 C-10 14 12 10 22 28" fill="none" stroke="${h.line}" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
    <path d="M-52 -44 C-34 -66 -8 -74 14 -70 C-8 -58 -30 -46 -44 -26 Z" fill="${h.light}" opacity="0.85"/></g>`;
const ribbon = (
  x,
  y,
  c,
  r,
) => `<g transform="translate(${x} ${y}) rotate(${r})" stroke="${line}" stroke-width="8" stroke-linejoin="round" fill="${c}">
    <path d="M0 0 C-30 -46 -74 -44 -78 -8 C-80 30 -34 34 0 0 Z"/><path d="M0 0 C30 -46 74 -44 78 -8 C80 30 34 34 0 0 Z"/>
    <path d="M-60 -14 Q-36 -14 -14 -2 M60 -14 Q36 -14 14 -2" fill="none" stroke-width="5" opacity="0.6"/><circle r="17"/></g>`;
const starPin = (x, y) =>
  `<path transform="translate(${x} ${y}) rotate(-12)" d="M0 -40 L11 -14 L38 -12 L17 6 L24 33 L0 18 L-24 33 L-17 6 L-38 -12 L-11 -14 Z" fill="#ffd84a" stroke="${line}" stroke-width="7" stroke-linejoin="round"/>`;
const glasses = (
  c,
) => `<g fill="#cfe6ff" fill-opacity="0.2" stroke="${c}" stroke-width="13" stroke-linejoin="round">
    <path d="M330 536 H484 C492 536 496 542 495 552 L486 622 C480 654 456 664 414 664 C370 664 344 652 336 618 L322 552 C320 542 324 536 330 536 Z"/>
    <path d="M694 536 H540 C532 536 528 542 529 552 L538 622 C544 654 568 664 610 664 C654 664 680 652 688 618 L702 552 C704 542 700 536 694 536 Z"/>
    <path d="M494 572 Q512 560 530 572" fill="none"/></g>
    <path d="M350 556 L384 556 L352 610 Z M556 556 L604 556 L566 630 Z" fill="#fff" opacity="0.5"/>`;
/** A cloth tied round the head over the bangs, and its ends flying behind. */
const headband = (
  c,
) => `<path d="M284 432 C330 356 694 356 740 432 L738 482 C690 408 334 408 286 482 Z" fill="${c}" stroke="${line}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M620 388 C690 400 726 416 740 432 L738 482 C716 446 680 428 634 420 Z" fill="#150f2c" opacity="0.25"/>
    <circle cx="512" cy="401" r="19" fill="#fff4dc"/>`;
const bandTies = (c) => `<g fill="${c}" stroke="${line}" stroke-width="9" stroke-linejoin="round">
    <path d="M716 440 C780 420 820 470 890 440 C880 480 896 500 916 520 C850 540 790 520 716 480 Z"/>
    <path d="M716 450 C770 480 780 550 840 590 C816 604 806 620 804 644 C750 620 720 560 706 480 Z"/></g>`;
const crown =
  () => `<g transform="translate(560 196) rotate(9)" stroke="${line}" stroke-width="9" stroke-linejoin="round">
    <path d="M-92 44 L-108 -44 L-54 -6 L0 -76 L54 -6 L108 -44 L92 44 C40 62 -40 62 -92 44 Z" fill="#ffc234"/>
    <path d="M20 -48 L54 -6 L108 -44 L92 44 C70 52 50 56 30 57 Z" fill="#d98a1c" stroke="none" opacity="0.7"/>
    <circle cx="0" cy="18" r="15" fill="#ff5a6e" stroke-width="7"/><circle cx="-54" cy="12" r="9" fill="#6fe0ff" stroke-width="6"/><circle cx="54" cy="12" r="9" fill="#6fe0ff" stroke-width="6"/></g>`;
const catEars = (h, inner) => {
  const ear = `<path d="M150 330 C160 230 196 150 246 104 C292 170 312 250 300 366 C250 316 200 306 150 330 Z" fill="${h.fill}" stroke="${h.line}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M190 292 C200 232 218 188 244 156 C268 206 276 258 270 314 C246 294 216 286 190 292 Z" fill="${inner}"/>
    <path d="M196 316 C214 280 226 268 232 240 C240 270 252 286 282 334" fill="${h.fill}" stroke="${h.line}" stroke-width="5" stroke-linejoin="round"/>`;
  return `<g transform="translate(92 34)">${ear}</g><g transform="translate(932 34) scale(-1 1)">${ear}</g>`;
};
const horn = (s) => `<g transform="translate(${C} 0) scale(${s} 1)">
    <path d="M96 292 C108 220 150 160 214 118 C214 190 206 260 170 322 C146 318 118 308 96 292 Z" fill="#fff1d2" stroke="${line}" stroke-width="9" stroke-linejoin="round"/>
    <path d="M150 316 C186 260 204 200 208 134 C218 200 208 262 172 322 Z" fill="#d9a566"/>
    <path d="M108 262 Q150 262 184 288 M128 218 Q164 220 200 240" fill="none" stroke="${line}" stroke-width="6" stroke-linecap="round" opacity="0.7"/></g>`;
const twinTails = (h) =>
  [-1, 1]
    .map((s) => {
      const t = [
        strand({ from: [724, 330], to: [860, 900], w: 190, bend: -120, end: 10 }),
        strand({ from: [724, 340], to: [760, 860], w: 120, bend: -90, end: 10 }),
        strand({ from: [724, 330], to: [930, 800], w: 110, bend: -120, end: 0 }),
      ];
      return `<g transform="translate(${C} 0) scale(${s} 1) translate(${-C} 0)">${t.map((l) => `<path d="${l.shape}" fill="${h.fill}" stroke="${h.line}" stroke-width="14" stroke-linejoin="round"/>`).join('')}${t.map((l) => `<path d="${l.shape}" fill="${h.fill}"/><path d="${l.shade}" fill="${h.shade}" opacity="0.6"/><path d="${l.edge}" fill="none" stroke="${h.line}" stroke-width="4.5" opacity="0.7"/>`).join('')}</g>`;
    })
    .join('');
const witchHat = () => `
    <path d="M300 352 C340 200 420 120 470 40 C520 20 600 30 690 110 C640 100 610 110 600 130 C660 200 700 270 724 352 Z" fill="#33286b" stroke="${line}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M600 130 C660 200 700 270 724 352 H600 C600 270 590 190 600 130 Z" fill="#150f2c" opacity="0.35"/>
    <path d="M306 300 C420 350 604 350 718 300 L732 366 C610 420 414 420 292 366 Z" fill="#ffc234" stroke="${line}" stroke-width="9"/>
    <path d="M96 392 C240 330 360 384 512 384 C664 384 784 330 928 392 C850 470 660 476 512 476 C364 476 174 470 96 392 Z" fill="#33286b" stroke="${line}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M150 400 C290 450 734 450 874 400 C800 462 650 470 512 470 C374 470 224 462 150 400 Z" fill="#150f2c" opacity="0.4"/>
    <path d="M512 306 l16 34 36 4 -27 25 8 36 -33 -18 -33 18 8 -36 -27 -25 36 -4 Z" fill="#fff6cf" stroke="${line}" stroke-width="7" stroke-linejoin="round"/>`;
const conicalHat = () => `
    <path d="M100 440 C250 330 410 190 512 108 C614 190 774 330 924 440 C800 482 660 492 512 492 C364 492 224 482 100 440 Z" fill="#f7dfa2" stroke="${line}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M512 108 C614 190 774 330 924 440 C840 470 740 482 640 488 C640 340 590 200 512 108 Z" fill="#cf9a4c" opacity="0.5"/>
    <path d="M430 178 Q512 214 594 178 M340 252 Q512 316 684 252 M246 330 Q512 420 778 330 M160 396 Q512 500 864 396" fill="none" stroke="#a8712c" stroke-width="6" opacity="0.7"/>
    <path d="M512 108 L330 484 M512 108 L450 492 M512 108 L574 492 M512 108 L694 484" stroke="#a8712c" stroke-width="4" opacity="0.4"/>
    <g transform="translate(690 408) scale(0.95)" stroke="${line}" stroke-width="7" stroke-linejoin="round"><path d="M0 34 C-70 34 -78 -4 -72 -18 C-48 -18 -24 0 0 34 C24 0 48 -18 72 -18 C78 -4 70 34 0 34 Z" fill="#ff8fba"/><path d="M0 34 C-44 10 -44 -30 -32 -46 C-14 -36 0 -10 0 34 C0 -10 14 -36 32 -46 C44 -30 44 10 0 34 Z" fill="#ffb3d1"/><path d="M0 34 C-24 0 -18 -44 0 -64 C18 -44 24 0 0 34 Z" fill="#ffe0ec"/></g>`;
const headphones = (c, glow) => `
    <path d="M266 560 C232 320 366 200 512 200 C658 200 792 320 758 560" fill="none" stroke="${line}" stroke-width="54" stroke-linecap="round"/>
    <path d="M266 560 C232 320 366 200 512 200 C658 200 792 320 758 560" fill="none" stroke="${c}" stroke-width="36" stroke-linecap="round"/>
    ${[-1, 1].map((s) => `<g transform="translate(${C + s * 254} 580)"><rect x="-46" y="-86" width="92" height="172" rx="42" fill="${c}" stroke="${line}" stroke-width="10"/><rect x="-24" y="-56" width="48" height="112" rx="24" fill="#26304f" stroke="${line}" stroke-width="6"/><path d="M0 -34 V34" stroke="${glow}" stroke-width="12" stroke-linecap="round"/></g>`).join('')}`;

/** The avatars: `bg` is [top, bottom, pattern, pattern colour]; `under`/`over` draw behind the head and over all. */
export const ANIME = {
  scout: {
    bg: ['#8fe08a', '#2f9e74', 'rays', '#c8f7a8'],
    hair: HAIR.brown,
    back: [SKULL],
    front: [
      ...tufts([
        [196, 40, 130],
        [172, 44, 150],
        [146, 40, 150],
        [118, 36, 130],
        [92, -38, 120],
        [66, -40, 160],
        [38, -44, 150],
        [12, -44, 150],
        [344, -40, 120],
      ]),
      ...messy(),
    ],
    skin: 'warm',
    eyes: { iris: '#b8692a', deep: '#57270f', glow: '#ffc65c' },
    brows: { color: '#4a2a20', set: [2, 0] },
    mouth: 'open',
    outfit: ['scarf', { coat: '#a5713f', main: '#38b36a', trim: '#ffc234' }],
  },

  odango: {
    bg: ['#ffb3cf', '#e8558f', 'petals', '#fff0f6'],
    hair: HAIR.black,
    back: [SKULL],
    behind: `${bun(300, 268, HAIR.black)}${bun(724, 268, HAIR.black)}`,
    front: [...side(196, 400, 330, 62, 12), ...parted()],
    skin: 'fair',
    eyes: { iris: '#a45a3a', deep: '#4c2118', glow: '#ffb27a', lash: 1 },
    brows: { color: '#2a2438', set: [0, 2] },
    mouth: 'open',
    outfit: ['scarf', { coat: '#7d5ba6', main: '#ff6fa5', trim: '#ffe07a' }],
    over: `${ribbon(330, 330, '#ff6fa5', -28)}${ribbon(694, 330, '#ff6fa5', 28)}`,
  },
  scholar: {
    bg: ['#a9c8ff', '#4567c9', 'dots', '#dce9ff'],
    hair: HAIR.black,
    back: [SKULL],
    front: [
      ...tufts([
        [176, 40, 110],
        [140, 40, 110],
        [80, -40, 120],
        [30, -44, 130],
        [4, -40, 110],
      ]),
      ...swept(),
    ],
    skin: 'fair',
    eyes: { iris: '#5f86c9', deep: '#22365f', glow: '#b8e2ff', lid: 0.8, narrow: 0.4 },
    brows: { color: '#1d1a2b', set: [8, -4] },
    mouth: 'smirk',
    outfit: ['uniform', { main: '#2f3a5f', trim: '#c23b4b', shirt: '#f5f3ff' }],
    marks: glasses('#20243a'),
  },
  ronin: {
    bg: ['#ffcf87', '#d8483a', 'rays', '#ffe7ae'],
    hair: HAIR.navy,
    back: [SKULL],
    behind: bandTies('#e23b3b'),
    front: [
      ...tufts([
        [190, 40, 120],
        [158, 40, 150],
        [120, 34, 170],
        [96, 26, 200],
        [62, -40, 140],
        [28, -44, 140],
        [0, -40, 120],
      ]),
      ...messy(-8),
    ],
    skin: 'warm',
    eyes: { iris: '#e9a13b', deep: '#7a3512', glow: '#ffe58a', lid: 0.82, narrow: 0.35 },
    brows: { color: '#16224a', set: [16, -10] },
    mouth: 'smirk',
    marks:
      '<path d="M640 636 L604 716 M612 662 l30 12 M600 684 l30 12" stroke="#b4553c" stroke-width="7" stroke-linecap="round"/>',
    outfit: ['kimono', { main: '#2c3e73', trim: '#e9edf8', inner: '#c8372f' }],
    over: headband('#e23b3b'),
  },
  neko: {
    bg: ['#c8b6ff', '#6a55c8', 'stars', '#fff7c9'],
    hair: HAIR.silver,
    back: [SKULL, 'M262 420 C200 620 216 800 262 960 H762 C808 800 824 620 762 420 Z'],
    behind: catEars(HAIR.silver, '#ffb7c9'),
    front: [...side(208, 400, 400, 84, 6), ...messy(-14)],
    skin: 'fair',
    eyes: {
      slit: true,
      lash: 1,
      left: { iris: '#56b8f0', deep: '#1d4f94', glow: '#c5f4ff' },
      right: { iris: '#f2b43c', deep: '#8c4a12', glow: '#fff0a0' },
    },
    brows: { color: '#7d87a8', set: [2, 2] },
    mouth: 'cat',
    outfit: ['hoodie', { main: '#3a3560', inner: '#f4f1ff', cord: '#ffc234' }],
  },
  mage: {
    bg: ['#5a4aa8', '#1c1a4c', 'stars', '#ffe58a'],
    hair: HAIR.violet,
    back: [
      SKULL,
      'M268 420 C180 620 190 820 236 980 H788 C834 820 844 620 756 420 Z',
      ...side(262, 560, 380, 90, 40),
    ],
    front: [...side(206, 400, 390, 92, 22), ...straight()],
    skin: 'fair',
    eyes: { iris: '#9a5be0', deep: '#3d1c80', glow: '#ff9ce6', lash: 1, lid: 0.94 },
    brows: { color: '#4a2f8a', set: [0, 0] },
    mouth: 'soft',
    outfit: ['robe', { main: '#2b2358', trim: '#6a45c0', gem: '#55e0e8' }],
    over: witchHat(),
    drop: 34,
  },
  idol: {
    bg: ['#9ff0ff', '#4aa3ee', 'stars', '#ffffff'],
    hair: HAIR.pink,
    back: [SKULL],
    behind: twinTails(HAIR.pink),
    front: [...side(200, 400, 300, 60, 8), ...parted(-6)],
    skin: 'fair',
    eyes: { iris: '#e8549a', deep: '#8a1f5c', glow: '#ffd0e8', lash: 1, shut: 'right' },
    brows: { color: '#b94a80', set: [0, 0] },
    mouth: 'fang',
    outfit: ['sailor', { main: '#ffffff', collar: '#5b7be8', bow: '#ffcf4a' }],
    over: `${ribbon(296, 340, '#5b7be8', -34)}${ribbon(728, 340, '#5b7be8', 34)}${starPin(404, 420)}`,
    tilt: -5,
  },
  ninja: {
    bg: ['#9db4d6', '#2c3a50', 'moon', '#f3f0d8'],
    hair: HAIR.black,
    back: [SKULL],
    front: [
      ...tufts([
        [186, 60, 140],
        [160, 60, 190],
        [134, 50, 220],
        [108, 44, 230],
        [80, 30, 220],
        [52, 14, 190],
        [24, 0, 160],
        [0, -30, 130],
      ]),
      ...swept(-20),
    ],
    skin: 'fair',
    eyes: { lid: 0.76, narrow: 0.5, iris: '#4fc08a', deep: '#12503f', glow: '#e2ffb0' },
    brows: { color: '#1d1a2b', set: [16, -8] },
    mouth: 'none',
    marks: `<g clip-path="url(#ninja-face)"><path d="M300 640 C400 616 460 650 512 640 C564 650 624 616 724 640 V820 H300 Z" fill="#4a3a78" stroke="${line}" stroke-width="9"/><path d="M420 700 Q512 740 604 700 M440 740 Q512 774 584 740" fill="none" stroke="${line}" stroke-width="5" opacity="0.55"/></g>`,
    outfit: ['mask', { main: '#3d2f5c', trim: '#6b4f9a' }],
  },
  oni: {
    bg: ['#ff9d6b', '#8e1f3d', 'dots', '#ffd3a6'],
    hair: HAIR.red,
    back: [
      SKULL,
      'M262 420 C190 600 200 760 230 900 L300 860 L330 960 H694 L724 860 L794 900 C824 760 834 600 762 420 Z',
    ],
    front: [
      ...tufts([
        [190, 36, 130],
        [160, 40, 130],
        [20, -40, 130],
        [350, -36, 130],
      ]),
      ...side(210, 400, 360, 80, 24),
      ...messy(4),
    ],
    skin: 'tan',
    eyes: { iris: '#f5a623', deep: '#8c2f10', glow: '#fff08a', slit: true, lash: 1, lid: 0.9 },
    brows: { color: '#7a1626', set: [14, -10] },
    mouth: 'fang',
    outfit: ['kimono', { main: '#3a2147', trim: '#ffc234', inner: '#7a1d3a' }],
    under: `${horn(1)}${horn(-1)}`,
  },
  prince: {
    bg: ['#fff0c2', '#6fb6e8', 'rays', '#ffffff'],
    hair: HAIR.blond,
    back: [SKULL],
    front: [
      ...tufts([
        [180, 30, 100],
        [112, 40, 90],
        [70, -40, 110],
        [10, -34, 110],
      ]),
      ...side(204, 410, 270, 70, 18),
      ...swept(6),
    ],
    skin: 'fair',
    eyes: { iris: '#3f8fe8', deep: '#163f8c', glow: '#b8f0ff', lid: 0.9 },
    brows: { color: '#b57a2c', set: [4, 0] },
    mouth: 'smile',
    outfit: ['robe', { main: '#f6f3ff', trim: '#3d63c9', gem: '#ff5a6e' }],
    over: crown(),
  },
  lotus: {
    bg: ['#c9f2d6', '#3fa58a', 'petals', '#ffc3d9'],
    hair: HAIR.black,
    back: [SKULL, 'M266 420 C214 620 214 830 236 1010 H788 C810 830 810 620 758 420 Z'],
    front: [...side(204, 400, 420, 88, 4), ...parted(-10)],
    skin: 'fair',
    eyes: { iris: '#7a4a2e', deep: '#2f1710', glow: '#f0b27a', lash: 1, lid: 0.94 },
    brows: { color: '#2a2438', set: [0, 2] },
    mouth: 'smile',
    outfit: ['aoDai', { main: '#fff5f8', trim: '#e8558f' }],
    over: conicalHat(),
    drop: 44,
  },
  android: {
    bg: ['#2b3a67', '#0c1430', 'sea', '#3fd9e8'],
    hair: HAIR.teal,
    back: [SKULL, ...side(222, 540, 200, 120, -10)],
    front: [...side(208, 410, 280, 92, -6), ...straight()],
    skin: 'fair',
    eyes: { iris: '#36d0d8', deep: '#0f5f80', glow: '#eaffb0', lash: 1 },
    brows: { color: '#1b7787', set: [2, 2] },
    mouth: 'flat',
    marks:
      '<path d="M330 640 l34 34 v22 M694 640 l-34 34 v22" fill="none" stroke="#36d0d8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    outfit: ['suit', { main: '#e8edf8', trim: '#26304f', glow: '#36e0e8' }],
    over: headphones('#f4f6ff', '#ff5a7a'),
  },
};

function draw(id, a) {
  const f = face(id, a);
  const [top, bottom, pattern, ink] = a.bg;
  const [outfit, colours] = a.outfit;
  const bangs = a.front.map((l) => l.shape).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs>
      <clipPath id="disc"><circle cx="${C}" cy="${C}" r="${DISC}"/></clipPath>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stop-color="${top}"/><stop offset="0.9" stop-color="${bottom}"/></linearGradient>
      <radialGradient id="halo" cx="50%" cy="45%" r="50%"><stop offset="0.3" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="fall" x1="0" y1="0" x2="0" y2="1"><stop offset="0.6" stop-color="#1a1440" stop-opacity="0"/><stop offset="1" stop-color="#1a1440" stop-opacity="0.2"/></linearGradient>
      <linearGradient id="hair" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="640"><stop offset="0.25" stop-color="${a.hair.fill}"/><stop offset="1" stop-color="${a.hair.tip ?? a.hair.fill}"/></linearGradient>
    </defs>
    <g clip-path="url(#disc)">
      <rect width="1024" height="1024" fill="url(#bg)"/>
      ${BACKDROPS[pattern](ink)}
      <circle cx="${C}" cy="470" r="400" fill="url(#halo)"/>
      <g transform="translate(${C} 560) rotate(${a.tilt ?? 0}) scale(${a.scale ?? 0.93}) translate(${-C} ${-582 + (a.drop ?? 0)})">
        ${a.behind ?? ''}
        ${backMass(a.back, a.hair)}
      </g>
      <g transform="translate(0 ${a.body ?? -34})">${f.neck}${OUTFITS[outfit](colours)}</g>
      <g transform="translate(${C} 560) rotate(${a.tilt ?? 0}) scale(${a.scale ?? 0.93}) translate(${-C} ${-582 + (a.drop ?? 0)})">
        ${a.under ?? ''}
        ${f.head}
        <g clip-path="url(#${id}-face)"><path d="${bangs}" transform="translate(6 26)" fill="${SKIN[a.skin].shade}" opacity="0.8"/></g>
        ${f.features}
        ${hairMass(a.front, a.hair, a.light)}
        <g opacity="0.72">${f.brows}</g>
        ${a.over ?? ''}
      </g>
      <rect width="1024" height="1024" fill="url(#fall)"/>
    </g>
  </svg>`;
}

/** Avatar `id` as an SVG of 1024 px, transparent outside its disc. */
export const animeAvatar = (id) => draw(id, ANIME[id]);
