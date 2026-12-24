/** Small DOM helpers, and numbers the way they are read in Vietnamese. */
import { type IconId, icon } from './icons.js';

type Child = Node | string | null | false | undefined;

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

export const pic = (id: IconId) => el('i', { class: 'pic', html: icon(id) });

/** Writes a text only when it has changed. */
export function write(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

/** Cut, never rounded up, to three figures or so. */
function short(n: number) {
  const steps = n < 10 ? 100 : n < 100 ? 10 : 1;
  return String(Math.floor(n * steps + 1e-6) / steps).replace('.', ',');
}

/** 1234 → "1.234", 12500 → "12,5k", 3400000 → "3,4tr". */
export function number(n: number): string {
  if (n < 10_000) return String(Math.floor(n + 1e-6)).replace(/\B(?=(\d{3})+$)/g, '.');
  for (const [unit, name] of [
    [1e3, 'k'],
    [1e6, 'tr'],
    [1e9, ' tỷ'],
    [1e12, ' nghìn tỷ'],
    [1e15, ' triệu tỷ'],
  ] as const)
    if (n / unit < 1000 || unit === 1e15) return `${short(n / unit)}${name}`;
  return '';
}

/** A factor or a rate: one decimal while it is small. */
export const some = (n: number) => (n < 100 ? short(n) : number(n));

/** A longer time in words: "3 giờ 12 phút". */
export function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} ngày`;
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
}
