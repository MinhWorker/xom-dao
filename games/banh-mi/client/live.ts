/** Small DOM helpers: elements built once, whose changing parts are watched and written on change. */
import { ICONS, type IconId } from './icons.js';

type Child = Node | string | null | false | undefined;

export interface Attrs {
  class?: string;
  type?: string;
  title?: string;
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
  if (attrs.title) node.title = attrs.title;
  if (attrs.label) node.setAttribute('aria-label', attrs.label);
  if (attrs.html) node.innerHTML = attrs.html;
  if (tag === 'button') node.setAttribute('type', 'button');
  if (attrs.onclick) node.addEventListener('click', attrs.onclick);
  for (const child of children) if (child) node.append(child);
  return node;
}

export const img = (src: string, more = '', alt = '') => {
  const node = document.createElement('img');
  node.src = src;
  node.alt = alt;
  node.className = more;
  node.draggable = false;
  return node;
};

export const pic = (id: IconId, more = '') => el('i', { class: `pic ${more}`, html: ICONS[id] });

/** The changing parts of one piece of the screen. */
export class Live {
  private readonly watched: (() => void)[] = [];

  /** Runs `write` whenever what `read` gives has changed. */
  watch<T>(read: () => T, write: (value: T) => void) {
    let last: T | undefined;
    let first = true;
    const run = () => {
      const now = read();
      if (!first && Object.is(now, last)) return;
      first = false;
      last = now;
      write(now);
    };
    this.watched.push(run);
    run();
  }

  text<E extends HTMLElement>(node: E, read: () => string): E {
    this.watch(read, (t) => {
      node.textContent = t;
    });
    return node;
  }

  flag<E extends HTMLElement>(node: E, name: string, read: () => boolean): E {
    this.watch(read, (on) => node.classList.toggle(name, on));
    return node;
  }

  /** Greys a button out; it still answers a tap, which says why. */
  able<E extends HTMLElement>(node: E, read: () => boolean): E {
    this.watch(read, (on) => {
      node.classList.toggle('off', !on);
      node.setAttribute('aria-disabled', String(!on));
    });
    return node;
  }

  /** A bar's fill, 0 to 1. */
  fill<E extends HTMLElement>(node: E, read: () => number): E {
    this.watch(
      () => Math.round(Math.max(0, Math.min(1, read())) * 200) / 200,
      (share) => {
        node.style.transform = `scaleX(${share})`;
      },
    );
    return node;
  }

  /** Builds its content anew whenever the key changes. */
  part<E extends HTMLElement>(node: E, key: () => string, build: (live: Live) => Child[]): E {
    let inner = new Live();
    this.watch(key, () => {
      inner = new Live();
      node.replaceChildren(...build(inner).filter((c): c is Node | string => Boolean(c)));
    });
    this.watched.push(() => inner.run());
    return node;
  }

  run() {
    for (const run of this.watched) run();
  }
}
