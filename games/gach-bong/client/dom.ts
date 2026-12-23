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

const petal = 'M0-2C-4.500-5-4.500-10 0-11 4.500-10 4.500-5 0-2z';
/** The flower a finished floor gives; `on` is whether it was earned. */
export const flower = (on: boolean) =>
  el('i', {
    class: on ? 'flower on' : 'flower',
    html: `<svg viewBox="-12 -12 24 24" aria-hidden="true">${[0, 60, 120, 180, 240, 300]
      .map((a) => `<path d="${petal}" transform="rotate(${a})"/>`)
      .join('')}<circle r="3.200"/></svg>`,
  });

export function flowers(n: number, of = 3) {
  const row = el('span', { class: 'flowers' });
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${n} trên ${of} bông`);
  for (let i = 0; i < of; i++) row.append(flower(i < n));
  return row;
}

const ICONS = {
  list: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  hint: 'M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2zM8.500 18.500h7V20h-7zM10 21h4v1.500h-4z',
  clear: 'M12 5V1L5.500 6.500 12 12V8a5.500 5.500 0 1 1-5.500 5.500h-3A8.500 8.500 0 1 0 12 5z',
  back: 'M15.500 3 6.500 12l9 9 2.300-2.300L11.100 12l6.700-6.700z',
  lock: 'M7 10V7.500a5 5 0 0 1 10 0V10h1.500v11h-13V10zm2.600 0h4.800V7.500a2.400 2.400 0 0 0-4.800 0z',
} as const;

export const icon = (id: keyof typeof ICONS) =>
  el('i', {
    class: 'icon',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`,
  });
