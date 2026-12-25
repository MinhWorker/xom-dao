type Child = Node | string | null | false | undefined;

export interface Attrs {
  class?: string;
  label?: string;
  html?: string;
  disabled?: boolean;
  data?: Record<string, string>;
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
  Object.assign(node.dataset, attrs.data);
  if (attrs.onclick) node.addEventListener('click', attrs.onclick);
  for (const child of children) if (child) node.append(child);
  return node;
}

/** A picture from `art.ts` or `scene.ts`. */
export const pic = (html: string, className = 'pic') => el('i', { class: className, html });
