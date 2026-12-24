const ICONS = {
  moi: '<path fill="#fff6dc" stroke="#7a4a1e" stroke-width="1.6" d="M4.5 14.500c-1.800-2.600-.6-5 2-5 .4-3 3.300-4.300 5.600-2.800 2.600-1.600 6 .2 5.800 3.200 2.700.4 3.400 3.300 1.600 5.200-1.400 2.700-4.800 3.500-7.500 2.700-3 .8-6-.4-7.500-3.300Z"/><path fill="#e3b566" d="M8 11.500a1.200 1.200 0 1 0 2.400 0 1.200 1.200 0 0 0-2.400 0Zm5.400 2.500a1.400 1.400 0 1 0 2.800 0 1.400 1.400 0 0 0-2.800 0ZM12.500 9a.9.9 0 1 0 1.800 0 .9.9 0 0 0-1.800 0Z"/>',
  kien: '<g fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"><path d="M11 10 8.500 5.500M13 10l1-5.500M15 10.500l3.500-4M11 14l-2.500 4.500M13 14l1 5.500M15 13.500l3.500 4M20 10.500l2-2.500M20 13.500l2 2.500"/></g><g fill="currentColor"><ellipse cx="6.200" cy="12" rx="4.700" ry="3.300"/><ellipse cx="13" cy="12" rx="3" ry="2"/><circle cx="18.300" cy="12" r="2.600"/></g>',
  to: '<path fill="currentColor" d="M2 19c2-1 3.500-4.500 5-8 1.400-3.300 2.800-6 5-6s3.600 2.700 5 6c1.500 3.500 3 7 5 8Z"/><path fill="#f8e7c4" d="M8.500 19c0-3.500 1.300-6 3.500-6s3.500 2.500 3.500 6Z"/>',
  vuong:
    '<path fill="currentColor" d="m3 7.500 4.600 4L12 4l4.400 7.500 4.600-4L19.200 18H4.800Z"/><path fill="currentColor" d="M4.800 19.500h14.400V21H4.800Z"/>',
  nha: '<path fill="currentColor" d="M12 3.500 2.500 11.500 4 13.200l1.500-1.300V20h13v-8.100l1.500 1.300 1.500-1.700Zm-2 16.500v-6h4v6Z" fill-rule="evenodd"/>',
  so: '<path fill="currentColor" fill-rule="evenodd" d="M5 3h12.500A1.500 1.500 0 0 1 19 4.500v15a1.500 1.500 0 0 1-1.500 1.500H5Zm3 4v2.200h8V7Zm0 4.500v2h5.500v-2Z"/>',
  sua: '<path fill="#fff3c4" stroke="#a86c12" stroke-width="1.600" d="M12 2.800c3.200 4.600 6 7.700 6 11.200a6 6 0 0 1-12 0c0-3.500 2.800-6.600 6-11.200Z"/><path fill="#f4bf3c" d="M8 14.500a4 4 0 0 0 5.500 3.600c-2.500-.4-4-1.600-4.200-4.100Z"/>',
  khoa: '<path fill="currentColor" fill-rule="evenodd" d="M7 10V8a5 5 0 0 1 10 0v2h1.500v10.500h-13V10Zm2.200 0h5.600V8a2.800 2.800 0 0 0-5.600 0Z"/>',
  xoa: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="m6 6 12 12M18 6 6 18"/>',
  dem: '<path fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" d="M4 12h15M13 5.500l6.500 6.500-6.500 6.500"/>',
  tay: '<path fill="#fff7e6" stroke="#3a1d10" stroke-width="1.500" stroke-linejoin="round" d="M9 13.500V4.800a1.900 1.900 0 0 1 3.800 0v5.400l5.200 1c1.700.4 2.700 1.700 2.500 3.500l-.7 4.200c-.3 1.900-1.700 3.100-3.600 3.100h-3.700c-1.300 0-2.400-.6-3.200-1.600L4.600 15c-1.300-1.800 1-3.800 2.600-2.400Z"/>',
} as const;

export type IconId = keyof typeof ICONS;

export const icon = (id: IconId) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>`;
