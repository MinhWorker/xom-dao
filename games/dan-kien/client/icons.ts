const ICONS = {
  kien: '<g fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"><path d="M11 10 8.500 5.500M13 10l1-5.500M15 10.500l3.500-4M11 14l-2.500 4.500M13 14l1 5.500M15 13.500l3.500 4M20 10.500l2-2.500M20 13.500l2 2.500"/></g><g fill="currentColor"><ellipse cx="6.200" cy="12" rx="4.700" ry="3.300"/><ellipse cx="13" cy="12" rx="3" ry="2"/><circle cx="18.300" cy="12" r="2.600"/></g>',
  khoa: '<path fill="currentColor" fill-rule="evenodd" d="M7 10V8a5 5 0 0 1 10 0v2h1.500v10.500h-13V10Zm2.200 0h5.600V8a2.800 2.800 0 0 0-5.600 0Z"/>',
  xoa: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="m6 6 12 12M18 6 6 18"/>',
  dem: '<path fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" d="M4 12h15M13 5.500l6.500 6.500-6.500 6.500"/>',
  tay: '<path fill="#fff7e6" stroke="#3a1d10" stroke-width="1.500" stroke-linejoin="round" d="M9 13.500V4.800a1.900 1.900 0 0 1 3.800 0v5.400l5.200 1c1.700.4 2.700 1.700 2.500 3.500l-.7 4.200c-.3 1.900-1.700 3.100-3.600 3.100h-3.700c-1.300 0-2.400-.6-3.200-1.600L4.600 15c-1.300-1.800 1-3.800 2.600-2.400Z"/>',
} as const;

export type IconId = keyof typeof ICONS;

export const icon = (id: IconId) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>`;
