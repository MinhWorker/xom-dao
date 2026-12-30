/** Line drawings as if cut into bronze, on a square of 24: one for each upgrade and scute that is not a thing to build. */
import type { NodeId, PerkId } from '../server/game/content.js';

const solid = 'fill="currentColor" stroke="none"';

export const GLYPHS = {
  ren: `<path d="M20 4 9 8l7 7zM12.5 11.5 5 19M4 15l5 5"/>`,
  nhanh: `<path d="M4 6l6 6-6 6M11 6l6 6-6 6M20 6v12"/>`,
  chum: `<path d="M4 12h15M4 17 17 21M4 7 17 3M15.5 9l4 3-4 3M14 1.5 18 3l-2.5 3.500M15.5 17.5 18 21l-4 1.5"/>`,
  xuyen: `<ellipse cx="12" cy="12" rx="3.5" ry="8"/><path d="M2 12h6M12 12h9M18 8.500l3.5 3.5-3.5 3.5"/>`,
  hiem: `<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" ${solid}/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>`,
  tang: `<path d="M8 16.5 6 12l2.5-4.500L13 6l4 3 .5 5-3.5 3.500zM10 10l2 2 3-1M3 5 1.5 3M20 4l2-2M21 18l2 1.500M4 20l-2 1.500M12 2.500V1M12 21v2"/>`,
  dam: `<path d="M12 2c1 4 6 6.5 6 12a6 6 0 0 1-12 0c0-3 2-4 2.5-6.500C10 9 10.5 10 11 11c1.5-2.5 1.5-5.5 1-9z"/><path d="M12 20c-2 0-3-1.5-3-3 0-1.5 1.5-2 3-4 1.5 2 3 2.5 3 4s-1 3-3 3z"/>`,
  lan: `<path d="M13 1.5 8 9h4l-2 6M10 15l-5 2M10 15l6 1M5 17l-2 5M16 16l5 3M16 16l-1 6"/>`,
  than: `<path d="M12 21V6M8.5 8.5 12 3l3.5 5.500M5 20 4 9.500M2 12l2-5 3 4M19 20l1-10.500M17 11l3-4 2 5M9 18l3 3 3-3"/>`,
  manh: `<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9M12 14v4"/>`,
  tho: `<path d="M5 21 14 9.500M10.5 5.5 18 12l3-3-3.5-3 .5-2.500L15 2z"/>`,
  gap: `<path d="M20 12a8 8 0 0 1-14.5 4.500M4 12A8 8 0 0 1 18.5 7.500M19 3v5h-5M5 21v-5h5"/>`,
  xa: `<path d="M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3.2" ${solid}/>`,
  nen: `<path d="M8 3h8M12 3v9M8 12h8v4H8zM3 20c3-2 5 1 9 0s6-1 9 0M5 16l-2-2M19 16l2-2"/>`,
  sau: `<path d="M12 2v10M9 2h6M7.5 12h9v4c0 3-2.5 5-4.5 6-2-1-4.5-3-4.5-6zM3 9v6M1 13l2 2.500L5 13M21 9v6M19 13l2 2.5 2-2.5"/>`,
  sat: `<path d="M2 21h20M4 21 7 6l3 15M9.5 15 12 3l2.5 12M14 21l3-15 3 15"/>`,
  re: `<path d="M1.5 14 12 5l10.5 9c-6 3-15 3-21 0zM6 17c0 3 2.5 5 6 5s6-2 6-5M8.5 12 12 5l3.5 7"/>`,
  thanh: `<path d="M3 21V7h3.500v3h3.500V7h4v3h3.500V7H21v14zM3 15h18M9 10v5M15 10v5M12 15v6M6 15v6M18 15v6"/>`,
  va: `<path d="M12 20C5 15 3 12 3 8.500A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.500C21 12 19 15 12 20zM12 9v6M9 12h6"/>`,
  gai: `<path d="M4 3v18h6V3zM10 5l8 1.500L10 9M10 10l10 2-10 2.500M10 16l8 2-8 2"/>`,
  thu: `<path d="M5 21c-1-4 0-7 2-9h10c2 2 3 5 2 9zM8 12V9h8v3M10 21v-4h4v4M10 5c0-1.5 2-1.5 2-3M14 6c0-1.5 1.5-1.5 1.5-3"/>`,
  kho: `<path d="M8 4h8l-1.5 3.500C19 9 20 12 20 15c0 4-3 6-8 6s-8-2-8-6c0-3 1-6 5.5-7.500zM12 11.5 15 15l-3 3.500L9 15z"/>`,
  vet: `<path d="M9 3l1.5 5L15 9.5 10.5 11 9 16l-1.5-5L3 9.5 7.5 8zM17.5 12l1 3.500L22 16.500l-3.5 1-1 3.5-1-3.5-3.5-1 3.5-1z"/>`,
  rua: `<path d="M6 20C5 11 9 4 18 3c-3 3-4 6-3 9M6 20c4 1 8-2 9-8M10 16c0-3 1-6 3-8"/>`,
  lay: `<path d="M3 12h18M17 8l4 4-4 4M6 4c5 2 7 5 7 8s-2 6-7 8M6 4v16"/>`,
  giap: `<path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6zM12 7l4 2.500v4L12 16l-4-2.500v-4z"/>`,
  dong: `<circle cx="12" cy="12" r="9"/><path d="M9 9h6v6H9zM12 3v3M12 18v3M3 12h3M18 12h3"/>`,
  trang: `<path d="M10 3a9 9 0 1 0 10 12A8 8 0 0 1 10 3zM15 5l3 3-3 3M19 5l3 3-3 3"/>`,
  duong: `<path d="M4 21c0-6 5-5 5-9s-4-3-4-6 3-4 6-3M12 3h8v6M20 3l-8 9M14 21h6"/>`,
  sach: `<path d="M5 4c3-1 5 0 7 2 2-2 4-3 7-2v14c-3-1-5 0-7 2-2-2-4-3-7-2zM12 6v14"/>`,
  so: `<path d="M12 3c-5 0-8 3-8 7 0 3 1 4.5 3 6v4h10v-4c2-1.5 3-3 3-6 0-4-3-7-8-7zM10 20v-3M14 20v-3"/><circle cx="8.7" cy="11" r="1.7" ${solid}/><circle cx="15.3" cy="11" r="1.7" ${solid}/>`,
  xoay: `<path d="M12 12c0-2 3-2 3 .5S12 17 9 16s-4-5-1.5-8S16 4 19 8s2 10-2 13"/>`,
  chan: `<path d="M8 21c-3 0-4-3-3-6s2-4 1-7 1-6 4-5 3 4 2.5 7S13 21 8 21zM17 6l4 3-4 3M21 9h-6"/>`,
  khoa: `<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.500v2.5"/>`,
  trong: `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6.5"/><path d="M12 7l1.2 3.300L16.5 9l-1.7 3 1.7 3-3.3-1.300L12 17l-1.2-3.300L7.5 15l1.7-3-1.7-3 3.3 1.300z" ${solid}/>`,
  mai: `<path d="M12 4c5 0 8 4 8 8.500S17 20 12 20s-8-3-8-7.500S7 4 12 4zM9 9h6l2 3.500L15 16H9l-2-3.500zM9 9 7 6M15 9l2-3M17 12.500h3M7 12.500H4M9 16l-1.5 3M15 16l1.5 3"/><path d="M10.5 4 12 1.5 13.5 4" ${solid}/>`,
  xeng: `<path d="M15 3l6 6M18 6l-8 8M12.5 11.5 4 20l-1-3 1.5-5 4-4z"/>`,
  nhanh2: `<path d="M3 5l8 7-8 7zM12 5l8 7-8 7z" ${solid}/>`,
  vong: `<path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 3v6h-6M20 12a8 8 0 0 1-14 5.300L4 15M4 21v-6h6"/>`,
  dem: `<path d="M10 3a9 9 0 1 0 11 11A8 8 0 0 1 10 3z" ${solid}/>`,
  len: `<path d="M12 20V5M6 11l6-6 6 6"/>`,
} as const;
export type GlyphId = keyof typeof GLYPHS;

export const NODE_GLYPH: Partial<Record<NodeId, GlyphId>> = {
  ...{ ren: 'ren', nhanh: 'nhanh', chum: 'chum', xuyen: 'xuyen', hiem: 'hiem', tang: 'tang' },
  ...{ dam: 'dam', lan: 'lan', than: 'than', manh: 'manh', tho: 'tho', gap: 'gap', xa: 'xa' },
  ...{ nen: 'nen', sau: 'sau', sat: 'sat', re: 're', thanh: 'thanh', va: 'va', gai: 'gai' },
  ...{ thu: 'thu', kho: 'kho', vet: 'vet' },
};
export const PERK_GLYPH: Record<PerkId, GlyphId> = {
  ...{ tim: 'rua', kim: 'lay', mong: 'tho', vay: 'giap', bung: 'dong', nhac: 'xa', mat: 'trang' },
  ...{ truoc: 'duong', nho: 'sach', cong: 'kho', gan: 'so', duoi: 'xoay', chan: 'chan' },
};

const LINES =
  'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

/** A drawing to stand in a line of text or on a button. */
export function glyph(id: GlyphId): HTMLElement {
  const node = document.createElement('i');
  node.className = 'glyph';
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" ${LINES}>${GLYPHS[id]}</svg>`;
  return node;
}
/** The same inside a drawing, `size` wide about its middle. */
export const engraved = (id: GlyphId, x: number, y: number, size: number): string =>
  `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})" ${LINES}>${GLYPHS[id]}</g>`;
