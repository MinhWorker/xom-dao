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

/** A biscuit in the shape of a bone; `on` is whether it was earned. */
export const bone = (on: boolean) =>
  el('i', {
    class: on ? 'bone on' : 'bone',
    html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.300 5.100a3 3 0 1 1 4.700 2.900 3 3 0 1 1-2.900 4.700L12.700 17.100a3 3 0 1 1-4.700 2.900 3 3 0 1 1-2.900-4.700 3 3 0 0 1 1.800-.2l8.200-8.200a3 3 0 0 1 .2-1.800z"/></svg>',
  });

export function bones(n: number, of = 3) {
  const row = el('span', { class: 'bones' });
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${n} trên ${of} khúc xương`);
  for (let i = 0; i < of; i++) row.append(bone(i < n));
  return row;
}

const ICONS = {
  list: 'M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z',
  undo: 'M9.500 3.500 3 9.500l6.500 6V11.500h4.300a3.700 3.700 0 0 1 0 7.400H7v3h6.800a6.700 6.700 0 0 0 0-13.400H9.500z',
  again:
    'M12 4.500V1L6.500 5.800 12 10.500V7.500a5.500 5.500 0 1 1-5.500 5.500h-3A8.500 8.500 0 1 0 12 4.500z',
  hint: 'M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2zM8.500 18.500h7V20h-7zM10 21h4v1.500h-4z',
  back: 'M15.500 3 6.500 12l9 9 2.300-2.300L11.100 12l6.700-6.700z',
  lock: 'M7 10V7.500a5 5 0 0 1 10 0V10h1.500v11h-13V10zm2.600 0h4.800V7.500a2.400 2.400 0 0 0-4.800 0z',
} as const;

export const icon = (id: keyof typeof ICONS) =>
  el('i', {
    class: 'icon',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`,
  });
