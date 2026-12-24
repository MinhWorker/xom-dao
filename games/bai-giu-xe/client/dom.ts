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

/** A motorbike helmet; `on` is whether it was earned. */
export const helmet = (on: boolean) =>
  el('i', {
    class: on ? 'helmet on' : 'helmet',
    html: '<svg viewBox="0 0 28 24" aria-hidden="true"><path class="shell" d="M3 15.500C2.500 7.500 7.800 2.500 14 2.500s10.800 4.200 11.200 11.200l.1 1.800z"/><path class="stripe" d="M11.800 2.700h4.400l.9 12.800h-6.200z"/><path class="brim" d="M2 14.800h23.400c1.600 0 2 2.900.2 3.200l-6.600.9H4.500c-2.800 0-3.600-4.100-2.500-4.100z"/><path class="strap" d="M7.500 19c.6 2.600 2.700 3.600 5.300 3.300"/></svg>',
  });

export function helmets(n: number, of = 3) {
  const row = el('span', { class: 'helmets' });
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${n} trên ${of} nón`);
  for (let i = 0; i < of; i++) row.append(helmet(i < n));
  return row;
}

const ICONS = {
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
