/** The card that tells of one upgrade and sells it; the drum and the shell share it. */
import { el, Live } from './live.js';

export interface Ware {
  icon: Node;
  name: string;
  says: string;
  /** What it does now, and after one more; `next` empty at the top. */
  now: string;
  next: string;
  /** What must be there first. */
  needs: string;
  price: string;
  coin: 'dong' | 'mong';
  payable: boolean;
  verb: string;
}

const FIRST_MS = 380;
const AGAIN_MS = 110;

export class Sheet {
  readonly node = el('div', { class: 'ware' });
  private readonly live = new Live();
  private readonly buy = el('button', { class: 'buy' });
  private holding = 0;

  constructor(read: () => Ware | null, key: () => string, act: () => void) {
    this.live.part(
      this.node,
      () => {
        const ware = read();
        return ware
          ? `${key()}|${ware.now}|${ware.next}|${ware.price}|${ware.payable}|${ware.needs}`
          : '';
      },
      () => {
        const ware = read();
        if (!ware) return [];
        this.buy.className = `buy ${ware.coin}${ware.payable ? '' : ' off'}`;
        this.buy.setAttribute('aria-disabled', String(!ware.payable));
        this.buy.replaceChildren(el('span', {}, ware.verb), el('b', {}, ware.price));
        const what = ware.now
          ? el(
              'p',
              { class: 'rank' },
              el('span', {}, ware.now),
              ware.next && el('i', {}, '›'),
              ware.next && el('b', {}, ware.next),
            )
          : null;
        return [
          el('div', { class: 'face' }, ware.icon),
          el('div', { class: 'say' }, el('h3', {}, ware.name), el('p', {}, ware.says), what),
          ware.needs
            ? el('p', { class: 'needs' }, ware.needs)
            : ware.price
              ? this.buy
              : el('p', { class: 'full' }, ware.now ? 'Hết bậc' : 'Đã có'),
        ];
      },
    );
    // Held down, it goes on buying.
    const stop = () => window.clearTimeout(this.holding);
    this.buy.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      act();
      const again = () => {
        if (read()?.payable && this.buy.isConnected) act();
        this.holding = window.setTimeout(again, AGAIN_MS);
      };
      stop();
      this.holding = window.setTimeout(again, FIRST_MS);
    });
    for (const name of ['pointerup', 'pointercancel', 'blur'] as const)
      window.addEventListener(name, stop);
    this.buy.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') act();
    });
  }

  update() {
    this.live.run();
  }
}
