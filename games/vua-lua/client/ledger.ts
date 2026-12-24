/**
 * Shows every change of goods, money and fame that the rules tell of: what comes flies to its place
 * and is counted up there, what goes drops a red number and flies to whoever takes it. Many small
 * changes are pooled into few.
 */
import type { Bag, Item, StationId } from '../server/game/content.js';
import { ITEM_IDS } from '../server/game/content.js';
import type { Event, State } from '../server/game/model.js';
import { money, number } from './format.js';
import { type Effects, GAIN, LOSS } from './fx.js';
import type { IconId } from './icons.js';
import type { Spot } from './places.js';
import { Pool, Tally } from './tally.js';

export type Account = Item | 'tien' | 'tieng';

/** Where things are in the window now; null for what cannot be seen. */
export interface Places {
  account(id: Account): Spot | null;
  plot(index: number): Spot | null;
  /** Null, too, for what stands in the other half of the farm; `exit` is the way there. */
  building(id: StationId | 'cho'): Spot | null;
  exit(): Spot | null;
  guest(order: number): Spot | null;
  goal(): Spot | null;
  /** Something of an account has arrived. */
  arrived(id: Account): void;
}

type Source = () => Spot | null;
const ICONS: Partial<Record<Account, IconId>> = { tien: 'ui:tien', tieng: 'ui:tieng' };
const iconOf = (id: Account) => ICONS[id] ?? (id as Item);
/** How many pictures stand for an amount: more for more, but never a swarm. */
const crowd = (n: number, most: number) =>
  Math.max(1, Math.min(most, Math.round(Math.log2(n + 1))));
const entries = (bag: Bag) => Object.entries(bag) as [Item, number][];
const signed = (id: Account, n: number, sign: '+' | '−') =>
  `${sign}${id === 'tien' ? money(n) : number(Math.max(1, Math.round(n)))}`;

export class Ledger {
  readonly tally = new Tally<Account>();
  private readonly gains = new Pool<{ id: Account; from: Source }>(0.8);
  private readonly losses = new Pool<{ id: Account; to: Source | null }>(2.4);

  constructor(
    private readonly fx: Effects,
    private readonly places: Places,
  ) {}

  /** Starts from what a farm has, with nothing under way. */
  reset(state: State) {
    this.gains.clear();
    this.losses.clear();
    this.fx.clear();
    this.read(state);
    this.tally.snap();
  }

  gain(id: Account, n: number, source: string, from: Source) {
    if (n <= 0) return;
    this.tally.send(id, n);
    this.gains.add(`${id} ${source}`, n, { id, from });
  }

  lose(id: Account, n: number, to: Source | null = null) {
    if (n > 0) this.losses.add(id, n, { id, to });
  }

  happen(event: Event) {
    const { places } = this;
    switch (event.kind) {
      case 'reap': {
        const from = () => places.plot(event.plot);
        this.gain(event.item, event.count, `p${event.plot}`, from);
        this.gain('rom', event.straw, `p${event.plot}`, from);
        break;
      }
      case 'done':
        this.lose('tien', event.cash);
        break;
      case 'feed':
        this.lose('rom', event.straw, () => places.plot(event.plot));
        break;
      case 'begin': {
        const to = () => places.building(event.station);
        for (const [item, n] of entries(event.takes)) this.lose(item, n, to);
        this.lose('tien', event.cash);
        break;
      }
      case 'made':
        for (const [item, n] of entries(event.makes))
          this.gain(item, n, event.station, () => places.building(event.station) ?? places.exit());
        break;
      case 'sold':
        this.lose(event.item, event.count);
        this.gain('tien', event.cash, 'cho', () => places.account(event.item));
        break;
      case 'delivered': {
        const at = places.guest(event.order);
        for (const [item, n] of entries(event.goods)) this.lose(item, n, () => at);
        this.gain('tien', event.cash, 'don', () => at);
        this.gain('tieng', event.fame, 'don', () => at);
        break;
      }
      case 'built':
      case 'bought':
        this.lose('tien', event.cash);
        break;
      case 'goal':
        this.gain('tien', event.cash, 'dich', places.goal);
        break;
    }
  }

  /** Whether any number shown has changed. */
  step(dt: number, state: State): boolean {
    this.read(state);
    for (const { n, more } of this.gains.step(dt)) this.bring(more.id, n, more.from());
    for (const { n, more } of this.losses.step(dt)) this.take(more.id, n, more.to?.() ?? null);
    return this.tally.step(dt);
  }

  private bring(id: Account, n: number, from: Spot | null) {
    const to = this.places.account(id);
    this.fx.fly(iconOf(id), from, to, crowd(n, id === 'tien' ? 6 : 4), (share) => {
      this.tally.land(id, n * share);
      this.places.arrived(id);
    });
    if (id === 'tien') this.fx.label(to && beside(to, 34, 42), signed(id, n, '+'), GAIN);
    else if (this.fx.calm && id !== 'tieng') this.fx.label(to, signed(id, n, '+'), GAIN, true);
  }

  private take(id: Account, n: number, to: Spot | null) {
    const from = this.places.account(id);
    // On a good's small chip the number stands in for its picture.
    if (id === 'tien') this.fx.label(from && beside(from, -16, 26), signed(id, n, '−'), LOSS);
    else this.fx.label(from, signed(id, n, '−'), LOSS, true);
    if (to) this.fx.fly(iconOf(id), from, to, crowd(n, 2), () => {});
  }

  private read(state: State) {
    for (const item of ITEM_IDS) this.tally.set(item, state.store[item]);
    this.tally.set('tien', state.cash);
    this.tally.set('tieng', state.fame);
  }
}

const beside = (at: Spot, dx: number, dy: number): Spot => ({ x: at.x + dx, y: at.y + dy });
