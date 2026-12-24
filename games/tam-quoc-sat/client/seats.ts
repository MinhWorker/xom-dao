/** Everyone's place at the table: the frame around their painting, their lives, cards and gear. */
import { faceOf, infoOf } from '../server/game/cards.js';
import { generalOf } from '../server/game/generals.js';
import type { Role, View } from '../server/game/model.js';
import { reach } from '../server/game/rules.js';
import { pictureEl } from './cards.js';
import { REALM_COLORS } from './heroes.js';
import type { Box, Layout } from './layout.js';

/** What a role's seal says. */
export const SEALS: Record<Role, string> = {
  chua: 'Chúa',
  phan: 'Phản',
  noi: 'Nội',
  do: 'Đỏ',
  xanh: 'Xanh',
};

interface Seat {
  el: HTMLButtonElement;
  gear: HTMLElement;
  at: (q: string) => HTMLElement;
}
const SLOTS = ['weapon', 'armor', 'far', 'near'] as const;

export const setBox = (el: HTMLElement, b: Box) =>
  Object.assign(el.style, {
    left: `${b.x}px`,
    top: `${b.y}px`,
    width: `${b.w}px`,
    height: `${b.h}px`,
  });

/** Changes an element's children only when `key` has changed. */
export function fill(el: HTMLElement, key: string, make: () => Node[]) {
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.replaceChildren(...make());
}

export class Seats {
  private readonly seats: Seat[];
  constructor(parent: HTMLElement, count: number, onTap: (seat: number) => void) {
    this.seats = Array.from({ length: count }, (_, seat) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'seat';
      el.innerHTML =
        '<span class="fates"></span><span class="role"></span><span class="count"></span><span class="plate"><b class="general"></b><span class="name"></span><span class="lives"></span></span><i class="clock"><i></i></i>';
      el.addEventListener('click', () => onTap(seat));
      const gear = document.createElement('button');
      gear.type = 'button';
      gear.className = 'gear';
      gear.addEventListener('click', () => onTap(seat));
      parent.append(el, gear);
      return { el, gear, at: (q: string) => el.querySelector(q) as HTMLElement };
    });
  }

  arrange(layout: Layout, sideOf: (seat: number) => number) {
    for (const [seat, { el, gear }] of this.seats.entries()) {
      const side = sideOf(seat);
      setBox(el, layout.panels[side] as Box);
      const spot = layout.gear[side];
      if (spot) setBox(gear, spot.box);
      gear.classList.toggle('row', !!spot?.row);
      el.classList.toggle('mine', side === 0);
      const box = layout.panels[side] as Box;
      el.classList.toggle('wide', box.w > box.h * 1.4);
    }
  }

  /** Follows the painting as it lunges and flinches. */
  move(seat: number, x: number, y: number, turn: number) {
    const el = this.seats[seat]?.el;
    if (el) el.style.transform = x || y ? `translate(${x}px, ${y}px) rotate(${turn}rad)` : '';
  }

  paint(
    v: View,
    look: {
      nameOf: (seat: number) => string;
      targets: readonly number[];
      picked: readonly number[];
      asked: readonly number[];
      friend: (seat: number) => boolean;
    },
  ) {
    for (const [seat, { el, gear, at }] of this.seats.entries()) {
      const f = v.fighters[seat];
      const id = f?.general;
      el.hidden = gear.hidden = !f || !id;
      if (!f || !id) continue;
      const info = generalOf(id);
      el.style.setProperty('--realm', REALM_COLORS[info.realm]);
      el.classList.toggle('turn', v.turn === seat && v.phase === 'play');
      el.classList.toggle('target', look.targets.includes(seat));
      el.classList.toggle('picked', look.picked.includes(seat));
      el.classList.toggle('asked', look.asked.includes(seat));
      el.classList.toggle('dead', f.dead);
      el.classList.toggle('weak', !f.dead && f.hp === 1);
      el.classList.toggle('friend', look.friend(seat));
      at('.general').textContent = info.name;
      at('.general').classList.toggle('long', info.name.length > 11);
      at('.name').textContent = look.nameOf(seat);
      el.ariaLabel = `${info.name}, ${look.nameOf(seat)}`;
      const count = at('.count');
      count.textContent = String(f.hand.length);
      count.hidden = f.dead;
      const role = at('.role');
      role.textContent = f.role ? SEALS[f.role] : '?';
      role.dataset.role = f.role ?? '';
      fill(at('.lives'), `${f.hp}/${f.max}`, () =>
        Array.from({ length: f.max }, (_, i) =>
          Object.assign(document.createElement('i'), { className: i < f.hp ? 'on' : '' }),
        ),
      );
      fill(at('.fates'), f.fates.join(), () => f.fates.map((c) => pictureEl(faceOf(c).kind)));
      const worn = SLOTS.map((s) => f.gear[s]);
      fill(gear, worn.join(), () =>
        SLOTS.flatMap((slot, i) => {
          const card = worn[i];
          if (card == null) return [];
          const el = pictureEl(faceOf(card).kind);
          el.classList.add('worn');
          const range = infoOf(faceOf(card).kind).range;
          const note =
            slot === 'weapon'
              ? String(range ?? reach(f))
              : slot === 'far'
                ? '+1'
                : slot === 'near'
                  ? '−1'
                  : '';
          if (note)
            el.append(Object.assign(document.createElement('small'), { textContent: note }));
          return [el];
        }),
      );
      gear.ariaLabel = `Trang bị của ${look.nameOf(seat)}`;
    }
  }

  /** Runs the bar of whoever is being waited for down from `left` to nothing (ms). */
  clock(asked: readonly number[], left: number, total: number) {
    for (const [seat, { at }] of this.seats.entries()) {
      const clock = at('.clock');
      const on = asked.includes(seat) && total > 0;
      clock.classList.toggle('on', on);
      const bar = clock.firstElementChild as HTMLElement;
      for (const a of bar.getAnimations()) a.cancel();
      if (on)
        bar.animate([{ transform: `scaleX(${left / total})` }, { transform: 'scaleX(0)' }], {
          duration: left,
          fill: 'forwards',
        });
    }
  }
}
