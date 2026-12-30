/** One banner at a time; the rest wait for their turn. */
import { el } from './live.js';

export interface News {
  face?: Node;
  title: string;
  text: string;
  more?: string;
  look: string;
  seconds: number;
}

export class NewsDesk {
  private queue: News[] = [];
  private left = -1;

  constructor(private readonly node: HTMLElement) {
    node.addEventListener('click', () => {
      this.left = Math.min(this.left, 0.01);
    });
  }

  clear() {
    this.queue = [];
    this.left = -1;
    this.node.classList.remove('on');
  }

  tell(item: News) {
    this.queue.push(item);
    if (this.queue.length > 4) this.queue.shift();
    if (this.left > 1.6) this.left = 1.6;
  }

  tick(dt: number) {
    this.left -= dt;
    if (this.left > 0) return;
    this.node.classList.remove('on');
    if (this.left > -0.25) return;
    const item = this.queue.shift();
    if (!item) return;
    this.left = item.seconds;
    this.node.replaceChildren(
      ...[
        item.face ? el('div', { class: 'face' }, item.face) : '',
        el(
          'div',
          {},
          el('b', {}, item.title),
          item.text && el('p', {}, item.text),
          item.more && el('em', {}, item.more),
        ),
      ].filter(Boolean),
    );
    this.node.className = `banner is-${item.look} on`;
  }
}
