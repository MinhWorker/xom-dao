type Child = Node | string | null | false;

export interface Attrs {
  class?: string;
  label?: string;
  html?: string;
  disabled?: boolean;
  onclick?: () => void;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs.class) node.className = attrs.class;
  if (attrs.label) node.setAttribute('aria-label', attrs.label);
  if (attrs.html) node.innerHTML = attrs.html;
  if (tag === 'button') node.setAttribute('type', 'button');
  if (attrs.disabled) node.setAttribute('disabled', '');
  if (attrs.onclick) node.addEventListener('click', attrs.onclick);
  for (const child of children) if (child) node.append(child);
  return node;
}

/** A star as a newspaper prints it; `on` is whether it was earned. */
export const star = (on: boolean) =>
  el('i', {
    class: on ? 'star on' : 'star',
    html: '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-10.500 2.900-3.600 10.300-3.100 4.600 1.700 6.500 8.900 0 5-6.500 8.900-4.600 1.700-10.300-3.100-2.900-3.600z"/></svg>',
  });

export function stars(n: number, of = 3) {
  const row = el('span', { class: 'stars' });
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${n} trên ${of} sao`);
  for (let i = 0; i < of; i++) row.append(star(i < n));
  return row;
}

const ICONS = {
  list: 'M4 4h16v3H4zM4 9.500h7V20H4zM13 9.500h7V12h-7zM13 13.500h7V16h-7zM13 17.500h7V20h-7z',
  back: 'M15.500 3 6.500 12l9 9 2.300-2.300L11.100 12l6.700-6.700z',
  pause: 'M6.500 4.500h4v15h-4zM13.500 4.500h4v15h-4z',
  undo: 'M9.500 3.500 3 9.500l6.500 6V11.400h4.200a3.600 3.600 0 0 1 0 7.200H8v2.900h5.700a6.500 6.500 0 0 0 0-13H9.500z',
  erase:
    'M14.200 3.600 21 10.400 12.400 19H20v2.200H7.600L3 16.600a1.600 1.600 0 0 1 0-2.200zM8.700 11.200 5.100 14.900l3.700 3.700h1.300l3-3z',
  note: 'M16.800 2.800 21.200 7.200 8.600 19.800 2.800 21.200 4.200 15.400zM6.300 16.500l-.7 1.900 1.900-.7z',
  pencil:
    'M3 3h5.500v5.500H3zM10.500 3H16v5.500h-5.500zM3 10.500h5.500V16H3zM19.200 9.300l2.900 2.900-7.700 7.700-3.900 1 1-3.900zM18 3h3v3.500h-3zM3 18h5.500v3H3z',
  hint: 'M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2zM8.500 18.500h7V20h-7zM10 21h4v1.500h-4z',
} as const;

export const icon = (id: keyof typeof ICONS) =>
  el('i', {
    class: 'icon',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[id]}"/></svg>`,
  });
