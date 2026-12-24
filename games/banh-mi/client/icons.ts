/** Small solid icons, painted with `currentColor` and a few colours of the sign. */
import type { Tag } from '../server/game/content.js';

const svg = (body: string) =>
  `<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  quay: svg(
    '<path d="M4 5h24l3 8a4 4 0 0 1-7 2 4 4 0 0 1-5 1 4 4 0 0 1-6 0 4 4 0 0 1-5-1 4 4 0 0 1-7-2zM5 19h22v8H5z"/><path d="M8 19v-3m16 3v-3" stroke="currentColor" stroke-width="2"/>',
  ),
  kep: svg(
    '<path d="M2 14C2 7 9 5 16 5s14 2 14 9c-5 2-23 2-28 0z"/><path d="M3 17c4-3 5 2 9 0s4 2 8 0 5 2 9 0v2c-4 2-5-2-9 0s-4-2-8 0-5-2-9 0z"/><path d="M3 22h26c0 4-5 5-13 5S3 26 3 22z"/>',
  ),
  so: svg(
    '<path d="M6 3h18a2 2 0 0 1 2 2v22a2 2 0 0 1-2 2H6zm5 6v2h10V9zm0 5v2h10v-2zm0 5v2h6v-2z" fill-rule="evenodd"/>',
  ),
  chuoi: svg(
    '<path d="M16 2a8 8 0 0 1 8 8c0 6-8 13-8 13S8 16 8 10a8 8 0 0 1 8-8zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/><path d="M7 20c-3 1-5 2-5 4 0 4 7 6 14 6s14-2 14-6c0-2-2-3-5-4l-2 3c2 .5 3 1 3 1.500 0 1-4 2.500-10 2.500S6 25.500 6 24.500c0-.5 1-1 3-1.500z"/>',
  ),
  khach: svg(
    '<path d="M16 28C6 21 2 16 2 10.500A7 7 0 0 1 16 8a7 7 0 0 1 14 2.500C30 16 26 21 16 28z"/>',
  ),
  tho: svg('<path d="M9 21V17A6 6 0 0 1 9 5a8 8 0 0 1 14 0 6 6 0 0 1 0 12v4zM9 24h14v5H9z"/>'),
  may: svg(
    '<path fill-rule="evenodd" d="M13 2h6l1 4 3 1.500 4-1 3 5-3 3v3l3 3-3 5-4-1-3 1.500-1 4h-6l-1-4-3-1.500-4 1-3-5 3-3v-3l-3-3 3-5 4 1L12 6zM16 11a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>',
  ),
  dau: svg('<path d="M12 3h8l1 6-2 6h7a2 2 0 0 1 2 2v5H4v-5a2 2 0 0 1 2-2h7l-2-6zM4 25h24v4H4z"/>'),
  tien: svg(
    '<rect x="2" y="7" width="28" height="18" rx="3" fill="#7fd6a0"/><rect x="5" y="10" width="22" height="12" rx="1.500" fill="none" stroke="#1f7a4c" stroke-width="1.600"/><circle cx="16" cy="16" r="4.600" fill="#1f7a4c"/>',
  ),
  loa: svg('<path d="M3 12h6l13-8v24L9 20H3zM25 11c3 2 3 8 0 10z"/><path d="M7 21h5l1 7H9z"/>'),
  khoa: svg(
    '<path d="M9 14v-4a7 7 0 0 1 14 0v4h2v14H7V14zm3 0h8v-4a4 4 0 0 0-8 0z" fill-rule="evenodd"/>',
  ),
  don: svg('<path d="M11 3h10l1 3h6v4H4V6h6zM6 12h20l-2 17H8z"/>'),
  xong: svg('<path d="M3 17l4-4 6 6L25 6l4 4-16 17z"/>'),
  thieu: svg(
    '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="5 4"/>',
  ),
  dich: svg('<path d="M6 3h3v26H6zM10 4h17l-5 6 5 6H10z"/>'),
  dong: svg('<path d="M7 4l9 9 9-9 3 3-9 9 9 9-3 3-9-9-9 9-3-3 9-9-9-9z"/>'),
  truoc: svg('<path d="M21 4l3 3-9 9 9 9-3 3L9 16z"/>'),
  sau: svg('<path d="M11 4L8 7l9 9-9 9 3 3 12-12z"/>'),
  'v:thit': svg(
    '<path d="M20 3c6 0 10 5 9 10s-7 8-12 7l-6 5c1 3-2 5-4 3 0-2-1-3-3-3-2-2 0-5 3-4l5-6C11 9 14 3 20 3z" fill="#e8614f"/><path d="M20 7c3 0 5 2 5 5" stroke="#ffc9b8" stroke-width="2.400" fill="none" stroke-linecap="round"/>',
  ),
  'v:bien': svg(
    '<path d="M2 16c5-9 15-9 20-2l7-6v16l-7-6c-5 7-15 7-20-2z" fill="#58b9e8"/><circle cx="9" cy="14.500" r="1.800" fill="#103f3c"/>',
  ),
  'v:beo': svg(
    '<path d="M16 2c6 8 9 12 9 17a9 9 0 0 1-18 0c0-5 3-9 9-17z" fill="#ffd23c"/><path d="M11 19c0 3 2 5 4 5" stroke="#fff6c8" stroke-width="2.400" fill="none" stroke-linecap="round"/>',
  ),
  'v:rau': svg(
    '<path d="M28 4C10 3 3 12 6 24l-3 5 3 1 3-5c12 2 20-6 19-21z" fill="#7ccc5a"/><path d="M9 23L22 10" stroke="#2f7a3a" stroke-width="2"/>',
  ),
  'v:cay': svg(
    '<path d="M20 8c3 0 5 2 5 5 0 9-9 16-21 16 9-4 10-9 11-15 0-4 2-6 5-6z" fill="#ff4b38"/><path d="M20 9c0-3 1-5 4-6" stroke="#7ccc5a" stroke-width="3" fill="none" stroke-linecap="round"/>',
  ),
  'v:ngot': svg(
    '<path d="M9 12L2 7v18l7-5zm14 0l7-5v18l-7-5z" fill="#ffb3d1"/><circle cx="16" cy="16" r="8.500" fill="#ff7ab0"/><path d="M12 13c3-2 6 0 5 3s-3 2-3 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
  ),
  'v:gion': svg(
    '<path d="M4 10l9-7 14 5 2 13-10 8-14-4z" fill="#e8a33a"/><path d="M12 4l3 8-6 5 7 3-2 7M15 12l9 1" stroke="#7a4312" stroke-width="2" fill="none"/>',
  ),
} as const;
export type IconId = keyof typeof ICONS;

export const tagIcon = (tag: Tag): IconId => `v:${tag}`;
