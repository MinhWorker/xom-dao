/**
 * The depth column of an old geological map: a band for each layer, with where the digger is and how
 * deep it has ever been. At the camp a band is picked to go down from.
 */
import { LAYERS } from '../server/game/content.js';
import { ROWS } from '../server/game/economy.js';
import type { State } from '../server/game/model.js';
import { el, Live } from './live.js';
import { STRATA } from './looks.js';

export class Column {
  /** The layer to go down from; follows the deepest until the player picks one. */
  from = 0;
  private picked = false;
  private readonly live = new Live();

  constructor(
    root: HTMLElement,
    private readonly state: () => State,
    onPick: () => void,
  ) {
    const s = state;
    LAYERS.forEach((layer, i) => {
      const band = el(
        'button',
        {
          class: `band band-${layer.id}`,
          onclick: () => {
            if (s().dive || i > s().reached) return;
            this.from = i;
            this.picked = i !== s().reached;
            onPick();
            this.update();
          },
        },
        el('span', { class: 'band-name' }, layer.name),
      );
      band.style.setProperty('--ground', STRATA[i]?.mark ?? '');
      band.style.flexGrow = String(layer.rows);
      this.live.flag(band, 'shut', () => i > s().reached);
      this.live.flag(band, 'from', () => !s().dive && this.from === i);
      this.live.watch(
        () => i > s().reached,
        (shut) => {
          band.setAttribute('aria-label', shut ? 'Chưa tới' : `Xuống từ ${layer.name}`);
          (band.firstChild as HTMLElement).textContent = shut ? '?' : layer.name;
        },
      );
      root.append(band);
    });
    const best = el('i', { class: 'best' });
    const here = el('i', { class: 'here' });
    root.append(best, here);
    const share = (row: number) => `${(Math.max(0, Math.min(ROWS, row)) / ROWS) * 100}%`;
    this.live.watch(
      () => s().deepest,
      (row) => {
        best.style.top = share(row);
        best.hidden = row === 0;
      },
    );
    this.live.watch(
      () => s().dive?.digger.y ?? -1,
      (row) => {
        here.style.top = share(row + 0.5);
        here.hidden = !s().dive;
      },
    );
    this.update();
  }

  update() {
    const { reached } = this.state();
    if (!this.picked || this.from > reached) {
      this.from = reached;
      this.picked = false;
    }
    this.live.run();
  }
}
