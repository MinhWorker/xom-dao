type Child = Node | string | null | false;

export interface Attrs {
  class?: string;
  label?: string;
  html?: string;
  style?: string;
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
  if (attrs.style) node.setAttribute('style', attrs.style);
  if (attrs.html) node.innerHTML = attrs.html;
  if (tag === 'button') node.setAttribute('type', 'button');
  if (attrs.disabled) node.setAttribute('disabled', '');
  if (attrs.onclick) node.addEventListener('click', attrs.onclick);
  for (const child of children) if (child) node.append(child);
  return node;
}

/** A row of pearls, `n` of them earned. */
export function pearls(n: number, of = 3) {
  const row = el('span', { class: 'pearls', label: `${n} trên ${of} ngọc trai` });
  row.setAttribute('role', 'img');
  for (let i = 0; i < of; i++) row.append(el('i', { class: i < n ? 'pearl on' : 'pearl' }));
  return row;
}

const spines = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const p = (x: number, y: number) => `${(12 + x).toFixed(1)} ${(12 + y).toFixed(1)}`;
  return `M${p(-s * 2 + c * 4, c * 2 + s * 4)}L${p(c * 11, s * 11)}L${p(s * 2 + c * 4, -c * 2 + s * 4)}z`;
}).join('');

/** A quarter of a ring, from one angle to another (degrees). */
function arc(from: number, to: number): string {
  const p = (r: number, a: number) =>
    `${(12 + r * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(12 + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
  return `M${p(10.5, from)}A10.500 10.500 0 0 1 ${p(10.5, to)}L${p(5, to)}A5 5 0 0 0 ${p(5, from)}z`;
}

const ICONS = {
  /** The dive chart: its hexagons. */
  list: 'M12 1l4.300 2.500v5L12 11 7.700 8.500v-5zM6.500 12l4.300 2.500v5L6.500 22l-4.300-2.500v-5zM17.500 12l4.300 2.500v5L17.500 22l-4.300-2.500v-5z',
  hint: 'M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2zM8.500 18.500h7V20h-7zM10 21h4v1.500h-4z',
  again: 'M12 5V1L5.500 6.500 12 12V8a5.500 5.500 0 1 1-5.500 5.500h-3A8.500 8.500 0 1 0 12 5z',
  back: 'M15.500 3 6.500 12l9 9 2.300-2.300L11.100 12l6.700-6.700z',
  /** A branch of coral. */
  dig: 'M10.500 22v-5L5 13V8a1.500 1.500 0 0 1 3 0v3.500l2.500 1.800V4a1.500 1.500 0 0 1 3 0v6l2.500-1.800V5.500a1.500 1.500 0 0 1 3 0v4.300L13.500 14v8z',
  /** A life ring, its bands cut out. */
  mark: `${[0, 90, 180, 270].map((a) => arc(a + 8, a + 82)).join('')}`,
  urchin: `${spines}M12 6.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11z`,
} as const;

export const icon = (id: keyof typeof ICONS) =>
  el('i', {
    class: `icon ${id}`,
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`,
  });
