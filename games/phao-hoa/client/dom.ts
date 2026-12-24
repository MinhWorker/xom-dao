type Child = Node | string | null | false;

export interface Attrs {
  class?: string;
  label?: string;
  html?: string;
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
  if (attrs.onclick) node.addEventListener('click', attrs.onclick);
  for (const child of children) if (child) node.append(child);
  return node;
}

/** Cut, never rounded up, to three figures or so. */
function short(n: number) {
  const steps = n < 10 ? 100 : n < 100 ? 10 : 1;
  return String(Math.floor(n * steps + 1e-6) / steps).replace('.', ',');
}

/** Money, kept in thousands of đồng, in the fewest letters: `850k`, `12,5tr`, `3,2 tỷ`. */
export function money(thousands: number) {
  if (thousands < 1000) return `${Math.floor(thousands)}k`;
  for (const [unit, name] of [
    [1e3, 'tr'],
    [1e6, ' tỷ'],
    [1e9, ' nghìn tỷ'],
    [1e12, ' triệu tỷ'],
  ] as const) {
    const n = thousands / unit;
    if (n < 1000 || unit === 1e12)
      return `${n < 1e6 ? short(n) : n.toExponential(2).replace('.', ',')}${name}`;
  }
  return '';
}
