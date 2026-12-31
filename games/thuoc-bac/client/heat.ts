/** The fire's scale: a wedge from out to roaring with a knob to drag, the four strengths beside it. */
import { FIRES } from '../server/game/model.js';
import { el, pic } from './dom.js';
import { flame } from './scene.js';
import { FIRE_NAMES } from './words.js';

const MOST = FIRES - 1;
const SHORT = ['Tắt', 'Nhỏ', 'Vừa', 'To'] as const;

export interface ScaleActions {
  free(): boolean;
  /** Another strength is chosen. */
  set(fire: number): void;
}

export class Scale {
  /** Where the knob is, between two strengths while it is dragged. */
  value = 0;
  private fire = -1;
  private pointer = -1;
  private readonly knob: HTMLElement;
  private readonly track: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly actions: ScaleActions,
  ) {
    // All its pictures stay in: Safari sends no more of a touch once what it began on is gone.
    this.knob = el(
      'div',
      { class: 'knob', label: 'Lửa' },
      ...Array.from({ length: FIRES }, (_, fire) => pic(flame(fire))),
    );
    this.knob.setAttribute('role', 'slider');
    this.knob.setAttribute('aria-orientation', 'vertical');
    this.knob.setAttribute('aria-valuemin', '0');
    this.knob.setAttribute('aria-valuemax', String(MOST));
    this.knob.tabIndex = 0;
    this.track = el('div', { class: 'track' }, el('i', { class: 'wedge' }), this.knob);
    root.replaceChildren(
      this.track,
      el(
        'div',
        { class: 'marks' },
        ...Array.from({ length: FIRES }, (_, i) => {
          const fire = MOST - i;
          const mark = el(
            'button',
            {
              data: { fire: String(fire) },
              label: FIRE_NAMES[fire] ?? '',
              onclick: () => this.ask(fire),
            },
            SHORT[fire] ?? '',
          );
          mark.tabIndex = -1;
          return mark;
        }),
      ),
    );
    root.addEventListener('pointerdown', (e) => {
      if (e.button || !e.isPrimary || !actions.free()) return;
      this.pointer = e.pointerId;
      if (e.isTrusted) root.setPointerCapture(e.pointerId);
      root.classList.add('held');
      this.follow(e);
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.pointer) this.follow(e);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      window.addEventListener(type, (e) => {
        if (e.pointerId === this.pointer) this.release();
      });
    window.addEventListener('blur', () => this.release());
    this.knob.addEventListener('keydown', (e) => {
      const to = {
        ArrowUp: this.fire + 1,
        ArrowRight: this.fire + 1,
        ArrowDown: this.fire - 1,
        ArrowLeft: this.fire - 1,
        Home: 0,
        End: MOST,
      }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      this.ask(Math.min(MOST, Math.max(0, to)));
    });
  }

  get held() {
    return this.pointer >= 0;
  }

  private ask(fire: number) {
    if (this.actions.free() && fire !== this.fire) this.actions.set(fire);
  }

  private follow(e: PointerEvent) {
    const { top, height } = this.track.getBoundingClientRect();
    const row = height / FIRES;
    this.value = Math.min(MOST, Math.max(0, (top + height - row / 2 - e.clientY) / row));
    this.place();
    this.ask(Math.round(this.value));
  }

  private release() {
    if (this.pointer < 0) return;
    this.pointer = -1;
    this.root.classList.remove('held');
    this.value = this.fire;
    this.place();
  }

  private place() {
    this.root.style.setProperty('--at', String((this.value + 0.5) / FIRES));
  }

  /** Shows the chosen strength; a knob in hand stays with the finger. */
  show(fire: number) {
    if (this.pointer < 0) {
      this.value = fire;
      this.place();
    }
    if (this.fire === fire) return;
    this.fire = fire;
    for (const [i, picture] of [...this.knob.children].entries())
      picture.toggleAttribute('hidden', i !== fire);
    this.knob.setAttribute('aria-valuenow', String(fire));
    this.knob.setAttribute('aria-valuetext', FIRE_NAMES[fire] ?? '');
    for (const mark of this.root.querySelectorAll<HTMLElement>('[data-fire]'))
      mark.setAttribute('aria-pressed', String(mark.dataset.fire === String(fire)));
  }
}
