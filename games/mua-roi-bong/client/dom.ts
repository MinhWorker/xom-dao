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

/** An oil lamp's flame in its glass; `on` is whether it was earned. */
export const lantern = (on: boolean) =>
  el('i', {
    class: on ? 'lantern on' : 'lantern',
    html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="glass" d="M8.600 3h6.800l-.5 3.200c2.300 1.600 3.300 3.700 3.300 6 0 2-.9 3.700-2.400 5H8.200c-1.500-1.300-2.400-3-2.400-5 0-2.300 1-4.400 3.300-6z"/><path class="flame" d="M12 7.300c2 2.200 2.700 3.600 2.700 5.200a2.700 2.700 0 0 1-5.400 0c0-1.600.700-3 2.700-5.200z"/><path class="base" d="M7.300 18h9.400l1.500 3.500H5.800z"/></svg>',
  });

const ICONS = {
  list: 'M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z',
  again:
    'M12 4.500V1L6.500 5.800 12 10.500V7.500a5.500 5.500 0 1 1-5.500 5.500h-3A8.500 8.500 0 1 0 12 4.500z',
  hint: 'M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2zM8.500 18.500h7V20h-7zM10 21h4v1.500h-4z',
  back: 'M15.500 3 6.500 12l9 9 2.300-2.300L11.100 12l6.700-6.700z',
  lock: 'M7 10V7.500a5 5 0 0 1 10 0V10h1.500v11h-13V10zm2.600 0h4.800V7.500a2.400 2.400 0 0 0-4.800 0z',
  roll: 'M12 4.200a7.800 7.800 0 0 1 7.600 6h2.700l-4 5.300-4-5.300h2.900a5.400 5.400 0 1 0-.7 4.600l2 1.400A7.800 7.800 0 1 1 12 4.200z',
  turn: 'M11 3h2v18h-2zM9 7v3.200H6.200V8L2 12l4.200 4v-2.200H9V17H8.900 9zM15 7v3.200h2.800V8L22 12l-4.200 4v-2.200H15z',
  size: 'M5.200 9.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM15.800 5.300a6.700 6.700 0 1 0 0 13.400 6.700 6.700 0 0 0 0-13.400z',
} as const;

export const icon = (id: keyof typeof ICONS) =>
  el('i', {
    class: 'icon',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`,
  });
