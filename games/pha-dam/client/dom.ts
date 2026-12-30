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

/** What each seal is for, cut into its face. */
const FACES = {
  rats: 'M5 14.500c1.500-4 5-6 8.500-5.600L15 6.200a2.300 2.300 0 0 1 3.200 3.100c1.700 1.500 2 4.200.8 5.900-1.300 1.700-3.500 2-6 2H8.500C6.500 17.200 5 16.200 5 14.500zM16.600 12a.9.9 0 1 0 0 1.800.9.9 0 0 0 0-1.800z',
  thrift:
    'M12 8.300c1-2 2.800-2.700 4.600-2.300-.3 1.600-1.200 2.700-2.700 3.100 2.300.6 3.700 2.300 3.700 4.600 0 2.900-2.400 5-5.600 5s-5.600-2.100-5.600-5c0-2.900 2.300-4.900 5.600-5.400z',
  jar: 'M8.500 5.500h7v2.300h-.8c2.400 1.200 3.300 3.200 3.100 5.500-.2 2.200-1.200 4-2.600 5.200H8.800c-1.400-1.200-2.400-3-2.600-5.200-.2-2.300.7-4.300 3.100-5.500h-.8zM12 10l-2.300 3L12 16l2.300-3z',
} as const;
export type Seal = keyof typeof FACES;
export const SEAL_LIST = ['rats', 'thrift', 'jar'] as const satisfies readonly Seal[];

/** A red seal pressed on paper; `on` is whether it was earned. */
export const seal = (face: Seal, on: boolean) =>
  el('i', {
    class: on ? 'seal on' : 'seal',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="wax" d="M3.200 2.600 20.500 2.200l1 1.200.3 17-1.300 1.400-17.200.2L2.200 20.600 2 3.900z"/><path class="cut" fill-rule="evenodd" d="${FACES[face]}"/></svg>`,
  });

/** The seals a level gave, as bits. */
export function seals(bits: number) {
  const row = el('span', { class: 'seals' });
  row.setAttribute('role', 'img');
  const n = (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
  row.setAttribute('aria-label', `${n} trên 3 con dấu`);
  SEAL_LIST.forEach((face, i) => {
    row.append(seal(face, (bits & (1 << i)) !== 0));
  });
  return row;
}

const ICONS = {
  list: 'M3.500 4.500 9 3l6 2 5.500-1.500V19L15 21l-6-2-5.500 1.500zM9 5.200v11.600l6 2V7z',
  again:
    'M12 4.500V1L6.500 5.800 12 10.500V7.500a5.500 5.500 0 1 1-5.500 5.500h-3A8.500 8.500 0 1 0 12 4.500z',
  hint: 'M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2zM8.500 18.500h7V20h-7zM10 21h4v1.500h-4z',
  back: 'M15.500 3 6.500 12l9 9 2.300-2.300L11.100 12l6.700-6.700z',
  lock: 'M7 10V7.500a5 5 0 0 1 10 0V10h1.500v11h-13V10zm2.600 0h4.800V7.500a2.400 2.400 0 0 0-4.800 0z',
} as const;

export const icon = (id: keyof typeof ICONS) =>
  el('i', {
    class: 'icon',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[id]}"/></svg>`,
  });
