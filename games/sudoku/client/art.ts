/** What lies on the café table around the paper, seen from above, as SVG. */

/** A glass of iced milk coffee with its straw, in a box of 240 × 240. `id` keeps its paints apart from another glass's. */
export const glass = (id: string) => `<svg viewBox="0 0 240 240" aria-hidden="true">
  <defs>
    <radialGradient id="${id}-cf" cx=".42" cy=".38" r=".75"><stop offset="0" stop-color="#b57a48"/><stop offset=".55" stop-color="#8a5229"/><stop offset="1" stop-color="#4f2a12"/></radialGradient>
    <linearGradient id="${id}-ic" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".78"/><stop offset=".5" stop-color="#f3dcc2" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>
    <filter id="${id}-sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>
  <ellipse cx="136" cy="140" rx="92" ry="90" fill="#0a1512" opacity=".55" filter="url(#${id}-sh)"/>
  <circle cx="116" cy="116" r="94" fill="#dfeae6" opacity=".34"/>
  <circle cx="116" cy="116" r="94" fill="none" stroke="#f6fffb" stroke-opacity=".75" stroke-width="3"/>
  <circle cx="116" cy="116" r="81" fill="url(#${id}-cf)"/>
  <g fill="url(#${id}-ic)" stroke="#fff" stroke-opacity=".6" stroke-width="1.600" stroke-linejoin="round">
    <path d="M64 84 101 66 119 101 82 120z"/><path d="M126 62 166 76 153 113 121 98z"/><path d="M75 131 112 126 118 164 80 168z"/><path d="M129 119 168 124 160 160 125 153z"/>
  </g>
  <g fill="none" stroke="#fff" stroke-linecap="round"><path d="M74 88 98 77M134 72 156 80M84 138 104 135M137 127 156 130" stroke-opacity=".85" stroke-width="3"/>
    <path d="M37 88A84 84 0 0 1 82 39" stroke-opacity=".9" stroke-width="6"/><path d="M195 146A85 85 0 0 1 168 184" stroke-opacity=".4" stroke-width="5"/></g>
  <path d="M118 112 214 30" stroke="#0a1512" stroke-opacity=".28" stroke-width="13" stroke-linecap="round" transform="translate(6 9)"/>
  <path d="M116 108 212 26" stroke="#e8573f" stroke-width="13" stroke-linecap="round"/>
  <path d="M116 108 212 26" stroke="#fff4e4" stroke-width="13" stroke-dasharray="9 15"/>
  <path d="M114 104 208 24" stroke="#fff" stroke-opacity=".5" stroke-width="2.500" stroke-linecap="round"/>
  <ellipse cx="212" cy="26" rx="5" ry="6" transform="rotate(50 212 26)" fill="#5c1c12"/>
</svg>`;

/** The blue ballpoint, its tip to the left, in a box of 420 × 60. */
export const PEN = `<svg viewBox="0 0 420 60" aria-hidden="true">
  <defs>
    <linearGradient id="pb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7fbff"/><stop offset=".32" stop-color="#cfdcea"/><stop offset=".36" stop-color="#eef5fb"/><stop offset=".7" stop-color="#b3c4d6"/><stop offset="1" stop-color="#8397ad"/></linearGradient>
    <linearGradient id="pc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a80e8"/><stop offset=".4" stop-color="#2549b8"/><stop offset="1" stop-color="#132a78"/></linearGradient>
    <linearGradient id="pt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#c99b3b"/><stop offset="1" stop-color="#7a5a1c"/></linearGradient>
    <filter id="ps" x="-10%" y="-60%" width="120%" height="260%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>
  <path d="M12 40 60 28H400V52H60z" fill="#0a1512" opacity=".5" filter="url(#ps)"/>
  <path d="M4 27 34 20V34z" fill="url(#pt)"/><path d="M32 19.500 62 14V40L32 34.500z" fill="url(#pc)"/>
  <path d="M62 14H352V40H62z" fill="url(#pb)"/><path d="M62 24.500H340V29.500H62z" fill="#2549b8" opacity=".75"/>
  <path d="M352 13H404Q412 13 412 21V33Q412 41 404 41H352z" fill="url(#pc)"/><path d="M356 17H402" stroke="#a9bdf6" stroke-width="2.500" stroke-linecap="round" opacity=".8"/>
</svg>`;

/** A cat, a boat and the weather, cut in black as small newspaper pictures are. */
export const CUTS = {
  cat: '<svg viewBox="0 0 120 70" aria-hidden="true"><path fill-rule="evenodd" d="M20 62C12 44 22 28 40 27C48 26 56 28 64 27L66 9 76 18C81 17 86 17 90 18L99 8 102 27C106 36 102 45 94 48C95 53 97 58 101 62H84C82 58 80 56 76 55L70 62H52C54 58 53 55 50 54C44 55 40 58 41 62zM78 31A2.800 2.800 0 1 0 78.100 31zM93 31A2.800 2.800 0 1 0 93.100 31zM83 38 88 38 85.500 41.500zM30 36 35 34 33 48 28 49zM42 32 47 32 46 46 41 47z"/><path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M22 54C8 52 4 40 12 32"/></svg>',
  boat: '<svg viewBox="0 0 120 70" aria-hidden="true"><path d="M8 38C36 50 84 50 112 34C106 50 92 56 62 56C32 56 16 52 8 38zM56 38V8C74 14 84 24 86 36C76 39 66 40 56 38zM52 38 34 35C40 28 47 22 52 14z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 62C12 58 18 58 26 62S42 66 50 62 66 58 74 62 90 66 98 62 110 59 116 61"/></svg>',
  sky: '<svg viewBox="0 0 120 70" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M46 6V1M27 13 23 9M19 32H12M27 50 23 54M65 13 69 9"/><path d="M52 60 48 68M68 60 64 68M84 60 80 68"/></g><circle cx="46" cy="31" r="18"/><path stroke="var(--paper)" stroke-width="3" d="M44 56C32 56 32 40 44 40C46 27 66 25 71 36C82 30 94 37 91 46C99 48 97 56 90 56z"/></svg>',
} as const;
