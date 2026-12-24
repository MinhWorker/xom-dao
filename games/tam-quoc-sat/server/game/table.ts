/**
 * The referee's hands: `Table` changes a copy of the State. `run` works through the stack until
 * someone has to answer; `answer` takes what they said.
 */
import { type Rng, type Seat, shuffle } from '@xomdao/sdk';
import { DECK, faceOf, infoOf, isRed, type Kind, type Slot, type Suit } from './cards.js';
import type { SkillId } from './generals.js';
import {
  type Ask,
  type Blow,
  type Fighter,
  type Frame,
  type Happening,
  LOG,
  paceOf,
  SEATS,
  type State,
  type Use,
} from './model.js';
import {
  aim,
  alive,
  answersFor,
  around,
  formsOf,
  gearCards,
  gearOf,
  has,
  skillAim,
  skillReady,
  winnersOf,
} from './rules.js';

/** What a player says to an `ask`; which fields count depends on its kind. */
export interface Reply {
  /** Cards played, thrown away or handed over; none means "no". */
  cards?: number[];
  /** One card of someone else or of the open ones; −1 is any from a hand. */
  card?: number;
  yes?: boolean;
  suit?: Suit;
  /** Vô Giải: let the whole trick go by, for all it is aimed at. */
  all?: boolean;
  /** Quan Tinh: the next cards first, and what goes under the deck. */
  top?: number[];
  bottom?: number[];
}

interface Tools {
  rng: Rng;
  reject(message: string): never;
  stat(seat: number, name: string): void;
}

const AT_ALL: readonly Kind[] = ['nam-man', 'van-tien', 'dao-vien', 'ngu-coc'];

export class Table {
  readonly s: State;
  private readonly happened: Happening[] = [];

  constructor(
    state: State,
    private readonly tools: Tools,
  ) {
    this.s = JSON.parse(JSON.stringify(state)) as State;
  }

  f(seat: number) {
    return this.s.fighters[seat] as Fighter;
  }

  say(h: Happening) {
    this.happened.push(h);
    this.s.log.push({ ...h, id: ++this.s.logged });
  }

  /** The State after everything that follows by itself. */
  done(): State {
    this.run();
    this.s.log = this.s.log.slice(-LOG);
    this.s.busy = this.happened.reduce((ms, h) => ms + paceOf(h), 0);
    return this.s;
  }

  private ask(ask: Ask) {
    this.s.ask = ask;
    this.s.asks++;
  }

  private push(...frames: Frame[]) {
    this.s.stack.push(...frames);
  }

  // ---------------------------------------------------------------------------------- Moving cards

  private next(): number | null {
    const { s } = this;
    if (!s.deck.length) {
      s.deck = shuffle(this.tools.rng, s.pile);
      s.pile = [];
    }
    return s.deck.pop() ?? null;
  }

  draw(seat: number, n: number) {
    const cards: number[] = [];
    for (let i = 0; i < n; i++) {
      const card = this.next();
      if (card !== null) cards.push(card);
    }
    if (!cards.length) return;
    this.f(seat).hand.push(...cards);
    this.say({ e: 'draw', seat, cards });
  }

  private skill(seat: number, skill: SkillId, targets: number[] = []) {
    const first = !this.s.staged.includes(skill);
    if (first) this.s.staged.push(skill);
    this.say({ e: 'skill', seat, skill, targets, first });
  }

  /** Takes a card from wherever a fighter has it. A lost piece of gear may bring Kiêu Cơ. */
  private lift(seat: number, card: number) {
    const f = this.f(seat);
    if (f.hand.includes(card)) {
      f.hand = f.hand.filter((c) => c !== card);
      return;
    }
    if (f.fates.includes(card)) {
      f.fates = f.fates.filter((c) => c !== card);
      return;
    }
    for (const slot of Object.keys(f.gear) as Slot[])
      if (f.gear[slot] === card) f.gear[slot] = null;
    if (has(f, 'kieu-co') && !f.dead) {
      this.skill(seat, 'kieu-co');
      this.draw(seat, 2);
    }
  }

  /** Cards go from a fighter to the pile; `by` made it happen. */
  private toss(seat: number, cards: readonly number[], by = seat) {
    if (!cards.length) return;
    this.say({ e: 'toss', seat, cards: [...cards], by });
    for (const card of cards) {
      this.lift(seat, card);
      this.s.pile.push(card);
    }
  }

  private judge(seat: number, why: Blow, good: (card: number) => boolean) {
    const card = this.next();
    if (card === null) return false;
    const ok = good(card);
    this.s.pile.push(card);
    this.say({ e: 'judge', seat, card, for: why, good: ok });
    return ok;
  }

  private heal(seat: number, by: Blow, n = 1) {
    const f = this.f(seat);
    const got = Math.min(n, f.max - f.hp);
    if (f.dead || got <= 0) return;
    f.hp += got;
    this.say({ e: 'heal', seat, n: got, by, hp: f.hp });
  }

  // ------------------------------------------------------------------------------------ The turn

  private startTurn(seat: number) {
    const { s } = this;
    s.turn = seat;
    s.turns++;
    s.step = 'start';
    s.bound = false;
    for (const f of s.fighters) Object.assign(f, { slashes: 0, given: 0, used: [] });
    this.say({ e: 'turn', seat });
    if (has(this.f(seat), 'quan-tinh')) {
      const cards = s.deck.slice(-alive(s).length).reverse();
      if (cards.length) {
        this.skill(seat, 'quan-tinh');
        this.push({ t: 'stars', seat, cards });
      }
    }
  }

  begin(seat: number) {
    this.say({ e: 'begin' });
    for (const s of around(this.s, seat)) this.draw(s, 4);
    this.startTurn(seat);
  }

  /** Nothing is left to settle: the turn goes on to its next step. */
  private advance() {
    const { s } = this;
    const seat = s.turn;
    const me = this.f(seat);
    if (me.dead) return this.startTurn(around(s, seat + 1)[0] as number);
    switch (s.step) {
      case 'start':
        s.step = 'judge';
        this.push(...me.fates.map((card): Frame => ({ t: 'fate', seat, card })));
        return;
      case 'judge': {
        s.step = 'draw';
        const more = has(me, 'anh-tu');
        if (more) this.skill(seat, 'anh-tu');
        // Whoever opens the Match draws one card less.
        this.draw(seat, (s.turns === 1 ? 1 : 2) + (more ? 1 : 0));
        return;
      }
      case 'draw':
        s.step = 'play';
        if (s.bound) s.step = 'discard';
        return;
      case 'play':
        this.ask({ kind: 'turn', seats: [seat] });
        return;
      case 'discard': {
        s.step = 'end';
        const n = me.hand.length - me.hp;
        if (n > 0) this.ask({ kind: 'discard', seats: [seat], n });
        return;
      }
      case 'end':
        if (has(me, 'be-nguyet')) {
          this.skill(seat, 'be-nguyet');
          this.draw(seat, 1);
        }
        this.startTurn(around(s, seat + 1)[0] as number);
    }
  }

  run() {
    const { s } = this;
    for (let i = 0; s.phase === 'play' && !s.ask; i++) {
      if (i > 5000) throw new Error('The table never settles');
      const frame = s.stack.pop();
      if (frame) this.settle(frame);
      else this.advance();
    }
  }

  // ------------------------------------------------------------------------------ What was played

  play(seat: number, as: Kind, cards: number[], targets: number[]) {
    const { s } = this;
    const me = this.f(seat);
    const info = infoOf(as);
    for (const c of cards) this.lift(seat, c);
    if (info.group === 'gear') {
      const card = cards[0] as number;
      const slot = info.slot as Slot;
      const old = me.gear[slot];
      if (old !== null) this.toss(seat, [old]);
      me.gear[slot] = card;
      this.say({ e: 'equip', seat, card });
      return;
    }
    if (info.group === 'fate') {
      const card = cards[0] as number;
      const to = as === 'thiem-dien' ? seat : (targets[0] as number);
      this.blame(seat, to, 1);
      this.f(to).fates.push(card);
      this.say({ e: 'fate', seat: to, card, from: seat });
      return;
    }
    s.table.push(...cards);
    s.muted = [];
    if (as === 'sat') me.slashes++;
    const everyone = around(s, seat);
    const at =
      as === 'nam-man' || as === 'van-tien'
        ? everyone.slice(1)
        : as === 'dao-vien'
          ? everyone.filter((x) => this.f(x).hp < this.f(x).max)
          : as === 'ngu-coc'
            ? everyone
            : targets.length
              ? targets
              : [seat];
    const use: Use = { from: seat, as, cards, targets: at };
    this.say({ e: 'use', seat, as, cards, targets: at });
    for (const t of targets) this.blame(seat, t, as === 'qua-ha' || as === 'thuan-thu' ? 0.7 : 1);
    if (as === 'ngu-coc') {
      for (const _ of at) {
        const card = this.next();
        if (card !== null) s.open.push(card);
      }
      this.say({ e: 'open', cards: [...s.open] });
      this.push({ t: 'sweep' });
    }
    this.push({ t: 'each', use, at: 0 });
  }

  useSkill(seat: number, skill: SkillId, cards: number[], targets: number[]) {
    const me = this.f(seat);
    if (!me.used.includes(skill)) me.used.push(skill);
    this.skill(seat, skill, targets);
    const to = targets[0] as number;
    switch (skill) {
      case 'nhan-duc': {
        for (const c of cards) this.lift(seat, c);
        this.f(to).hand.push(...cards);
        this.say({ e: 'pass', seat: to, from: seat, cards });
        this.blame(seat, to, -0.5);
        const before = me.given;
        me.given += cards.length;
        if (before < 2 && me.given >= 2) this.heal(seat, skill);
        return;
      }
      case 'che-hanh':
        this.toss(seat, cards);
        this.draw(seat, cards.length);
        return;
      case 'phan-gian':
        this.blame(seat, to, 1);
        this.push({ t: 'suit', seat: to, from: seat });
        return;
      case 'ket-nhan':
        this.toss(seat, cards);
        this.heal(seat, skill);
        this.heal(to, skill);
        this.blame(seat, to, -1);
        return;
      case 'ly-gian': {
        this.toss(seat, cards);
        for (const t of targets) this.blame(seat, t, 0.6);
        const use: Use = {
          from: to,
          as: 'quyet-dau',
          cards: [],
          targets: [targets[1] as number],
        };
        this.say({ e: 'use', seat: to, as: 'quyet-dau', cards: [], targets: use.targets });
        this.push({ t: 'effect', use, to: use.targets[0] as number });
      }
    }
  }

  /** Everyone sees who goes against whom. */
  private blame(from: number, to: number, n: number) {
    const { malice, fighters, mode } = this.s;
    if (mode === 'doi' || from === to) return;
    const side = fighters[to]?.role === 'chua' ? 1.5 : -0.35 * (malice[to] ?? 0);
    const now = (malice[from] ?? 0) + n * Math.max(-1.5, Math.min(1.5, side));
    malice[from] = Math.max(-6, Math.min(6, now));
  }

  private settle(frame: Frame) {
    const { s } = this;
    switch (frame.t) {
      case 'each': {
        const { use, at } = frame;
        const to = use.targets[at];
        if (to === undefined) {
          const left = use.cards.filter((c) => s.table.includes(c));
          s.table = s.table.filter((c) => !left.includes(c));
          s.pile.push(...left);
          return;
        }
        this.push({ t: 'each', use, at: at + 1 });
        if (this.f(to).dead) return;
        const effect: Frame = { t: 'effect', use, to };
        if (infoOf(use.as).group !== 'trick') return this.push(effect);
        return this.push({
          t: 'shield',
          as: use.as,
          from: use.from,
          to,
          negated: false,
          by: use.from,
          go: effect,
          stopped: null,
        });
      }
      case 'shield': {
        const seats = alive(s).filter(
          (x) =>
            x !== frame.by && !s.muted.includes(x) && answersFor(this.f(x), 'vo-giai').length > 0,
        );
        if (!seats.length) return this.unshield(frame);
        this.push(frame);
        const { as, from, to, negated } = frame;
        return this.ask({ kind: 'shield', seats, as, from, to, negated });
      }
      case 'effect':
        return this.effect(frame.use, frame.to);
      case 'need':
        return this.need(frame);
      case 'chase':
        if (this.f(frame.to).dead || this.f(frame.seat).dead) return;
        if (!this.f(frame.seat).hand.length) return;
        this.push(frame);
        return this.ask({ kind: 'chase', seats: [frame.seat], to: frame.to });
      case 'take': {
        const from = this.f(frame.from);
        if (this.f(frame.seat).dead || from.dead) return;
        if (!from.hand.length && !gearCards(from).length && !from.fates.length) return;
        this.push(frame);
        return this.ask({ kind: 'take', seats: [frame.seat], from: frame.from, as: frame.as });
      }
      case 'harvest':
        if (this.f(frame.seat).dead || !s.open.length) return;
        if (s.open.length === 1) return this.harvest(frame.seat, s.open[0] as number);
        this.push(frame);
        return this.ask({ kind: 'harvest', seats: [frame.seat] });
      case 'sweep':
        s.pile.push(...s.open);
        s.open = [];
        return;
      case 'hurt':
        return this.hurt(frame);
      case 'after': {
        const f = this.f(frame.seat);
        if (f.dead) return;
        const cards = frame.cards.filter((c) => s.table.includes(c));
        if (has(f, 'gian-hung') && cards.length) {
          s.table = s.table.filter((c) => !cards.includes(c));
          f.hand.push(...cards);
          this.skill(frame.seat, 'gian-hung');
          this.say({ e: 'pass', seat: frame.seat, from: frame.seat, cards, open: true });
        }
        const { from } = frame;
        if (has(f, 'cuong-liet') && from !== null && from !== frame.seat && !this.f(from).dead) {
          this.push({ ...frame, cards: [] });
          this.ask({ kind: 'revenge', seats: [frame.seat], from });
        }
        return;
      }
      case 'dying': {
        const f = this.f(frame.seat);
        if (f.hp > 0 || f.dead) return;
        const helper = frame.order[0];
        if (helper === undefined) return this.die(frame.seat, frame.from);
        if (this.f(helper).dead || !answersFor(this.f(helper), 'dao').length)
          return this.push({ ...frame, order: frame.order.slice(1) });
        this.push(frame);
        return this.ask({ kind: 'save', seats: [helper], dying: frame.seat });
      }
      case 'pay': {
        const f = this.f(frame.seat);
        if (f.dead) return;
        if (f.hand.length + gearCards(f).length < 2) return this.suffer(frame.seat, frame.to);
        this.push(frame);
        return this.ask({ kind: 'pay', seats: [frame.seat], to: frame.to });
      }
      case 'suit':
        if (this.f(frame.seat).dead || !this.f(frame.from).hand.length) return;
        this.push(frame);
        return this.ask({ kind: 'suit', seats: [frame.seat], from: frame.from });
      case 'stars':
        this.push(frame);
        return this.ask({ kind: 'stars', seats: [frame.seat], cards: frame.cards });
      case 'fate': {
        const f = this.f(frame.seat);
        if (f.dead || !f.fates.includes(frame.card)) return;
        f.fates = f.fates.filter((c) => c !== frame.card);
        s.table.push(frame.card);
        s.muted = [];
        const { seat, card } = frame;
        return this.push({
          t: 'shield',
          as: faceOf(card).kind,
          from: seat,
          to: seat,
          negated: false,
          by: -1,
          go: { t: 'judged', seat, card, foiled: false },
          stopped: { t: 'judged', seat, card, foiled: true },
        });
      }
      case 'judged':
        return this.judged(frame.seat, frame.card, frame.foiled);
    }
  }

  private unshield(frame: Extract<Frame, { t: 'shield' }>) {
    if (!frame.negated) return this.push(frame.go);
    this.say({ e: 'foiled', seat: frame.to, as: frame.as });
    if (frame.stopped) this.push(frame.stopped);
  }

  private judged(seat: number, card: number, foiled: boolean) {
    const { s } = this;
    const { kind } = faceOf(card);
    s.table = s.table.filter((c) => c !== card);
    if (kind === 'lac-bat') {
      s.pile.push(card);
      if (foiled) return;
      if (this.judge(seat, kind, (c) => faceOf(c).suit === 1)) return;
      s.bound = true;
      this.say({ e: 'skip', seat });
      return;
    }
    const struck =
      !foiled &&
      !this.judge(seat, kind, (c) => {
        const { suit, rank } = faceOf(c);
        return !(suit === 0 && rank >= 2 && rank <= 9);
      });
    if (struck) {
      s.table.push(card);
      this.push({ t: 'each', use: { from: seat, as: kind, cards: [card], targets: [] }, at: 0 });
      this.push({ t: 'hurt', seat, from: null, n: 3, by: kind, cards: [card] });
      return;
    }
    const to =
      around(s, seat + 1).find(
        (x) => !this.f(x).fates.some((c) => faceOf(c).kind === 'thiem-dien'),
      ) ?? seat;
    this.f(to).fates.push(card);
    this.say({ e: 'fate', seat: to, card, from: seat });
  }

  private effect(use: Use, to: number) {
    const { s } = this;
    const { from, as, cards } = use;
    const need = (seat: number, what: 'sat' | 'thiem', left = 1, against = from): Frame => ({
      t: 'need',
      seat,
      need: what,
      left,
      from: against,
      use,
      tried: false,
    });
    switch (as) {
      case 'sat': {
        const armor =
          gearOf(this.f(from), 'weapon') === 'thanh-cong' ? null : gearOf(this.f(to), 'armor');
        const black = cards.length > 0 && cards.every((c) => !isRed(c));
        if (armor === 'nhan-vuong' && black) {
          this.say({ e: 'evade', seat: to, from, by: 'nhan-vuong' });
          return;
        }
        const fierce = has(this.f(from), 'vo-song');
        if (fierce) this.skill(from, 'vo-song', [to]);
        return this.push(need(to, 'thiem', fierce ? 2 : 1));
      }
      case 'quyet-dau':
        if (has(this.f(from), 'vo-song')) this.skill(from, 'vo-song', [to]);
        else if (has(this.f(to), 'vo-song')) this.skill(to, 'vo-song', [from]);
        return this.push(need(to, 'sat', has(this.f(from), 'vo-song') ? 2 : 1));
      case 'nam-man':
        return this.push(need(to, 'sat'));
      case 'van-tien':
        return this.push(need(to, 'thiem'));
      case 'dao':
      case 'dao-vien':
        return this.heal(to, as);
      case 'vo-trung':
        return this.draw(to, 2);
      case 'ngu-coc':
        if (s.open.length) this.push({ t: 'harvest', seat: to });
        return;
      case 'qua-ha':
      case 'thuan-thu':
        return this.push({ t: 'take', seat: from, from: to, as });
    }
  }

  private need(frame: Extract<Frame, { t: 'need' }>) {
    const { seat, from, use } = frame;
    const f = this.f(seat);
    if (f.dead) return;
    if (frame.left <= 0) return this.met(frame);
    if (frame.need === 'thiem' && !frame.tried && gearOf(f, 'armor') === 'bat-quai') {
      const pierced = use.as === 'sat' && gearOf(this.f(from), 'weapon') === 'thanh-cong';
      if (!pierced) {
        if (this.judge(seat, 'bat-quai', isRed)) {
          if (frame.left === 1) this.say({ e: 'evade', seat, from, by: 'bat-quai' });
          return this.push({ ...frame, left: frame.left - 1 });
        }
        return this.push({ ...frame, tried: true });
      }
    }
    if (!f.hand.length) return this.unmet(frame);
    this.push(frame);
    this.ask({
      kind: 'need',
      seats: [seat],
      need: frame.need,
      left: frame.left,
      from,
      as: use.as,
    });
  }

  /** Enough was answered. */
  private met({ seat, from, use }: Extract<Frame, { t: 'need' }>) {
    if (use.as === 'sat' && gearOf(this.f(from), 'weapon') === 'thanh-long' && !this.f(from).dead)
      this.push({ t: 'chase', seat: from, to: seat });
    if (use.as === 'quyet-dau')
      this.push({
        t: 'need',
        seat: from,
        need: 'sat',
        left: has(this.f(seat), 'vo-song') ? 2 : 1,
        from: seat,
        use,
        tried: false,
      });
  }

  private unmet({ seat, from, use }: Extract<Frame, { t: 'need' }>) {
    this.push({ t: 'hurt', seat, from, n: 1, by: use.as, cards: use.cards });
  }

  private harvest(seat: number, card: number) {
    this.s.open = this.s.open.filter((c) => c !== card);
    this.f(seat).hand.push(card);
    this.say({ e: 'pick', seat, card });
  }

  private suffer(seat: number, to: number) {
    this.push({ t: 'hurt', seat, from: to, n: 1, by: 'cuong-liet', cards: [] });
  }

  private hurt({ seat, from, n, by, cards }: Extract<Frame, { t: 'hurt' }>) {
    const f = this.f(seat);
    if (f.dead) return;
    f.hp -= n;
    this.say({ e: 'hurt', seat, from, n, by, hp: f.hp });
    if (from !== null) {
      this.tools.stat(from, 'sat-thuong');
      const horse = f.gear.far ?? f.gear.near;
      if (by === 'sat' && horse !== null && gearOf(this.f(from), 'weapon') === 'ky-lan')
        this.toss(seat, [horse], from);
    }
    this.push({ t: 'after', seat, from, cards });
    if (f.hp <= 0) {
      this.say({ e: 'dying', seat });
      this.push({ t: 'dying', seat, from, order: around(this.s, this.s.turn) });
    }
  }

  private die(seat: number, from: number | null) {
    const { s } = this;
    const f = this.f(seat);
    f.dead = true;
    f.hp = 0;
    const role = f.role as NonNullable<Fighter['role']>;
    this.say({ e: 'die', seat, from, role });
    s.pile.push(...f.hand, ...gearCards(f), ...f.fates);
    Object.assign(f, { hand: [], fates: [] });
    f.gear = { weapon: null, armor: null, far: null, near: null };
    if (from !== null && from !== seat) this.tools.stat(from, 'ha-guc');
    const winners = winnersOf(s.fighters);
    if (winners) {
      Object.assign(s, { winners, phase: 'over', ask: null, stack: [] });
      s.pile.push(...s.table, ...s.open);
      s.table = [];
      s.open = [];
      this.say({ e: 'end', winners });
      return;
    }
    if (s.mode === 'doi') {
      const mate = (seat + 2) % SEATS;
      if (!this.f(mate).dead) this.draw(mate, 2);
      return;
    }
    if (from === null || from === seat || this.f(from).dead) return;
    if (role === 'phan') this.draw(from, 3);
  }

  // ------------------------------------------------------------------------------------- Answers

  /** The one asked says something; refuses what the rules don't allow. */
  answer(seat: number, reply: Reply) {
    const { s, tools } = this;
    const ask = s.ask;
    if (!ask?.seats.includes(seat) || ask.kind === 'turn') return tools.reject('Chưa tới lượt bạn');
    const cards = reply.cards ?? [];
    if (new Set(cards).size !== cards.length) return tools.reject('Bài không hợp lệ');
    const f = this.f(seat);
    const owned = [...f.hand, ...gearCards(f)];

    if (ask.kind === 'shield') {
      const frame = s.stack.at(-1) as Extract<Frame, { t: 'shield' }>;
      if (cards.length) {
        this.throwIn(seat, 'vo-giai', cards, ask.from);
        s.stack.pop();
        s.ask = null;
        this.push({ ...frame, negated: !frame.negated, by: seat });
        return;
      }
      if (reply.all && AT_ALL.includes(ask.as)) s.muted.push(seat);
      ask.seats = ask.seats.filter((x) => x !== seat);
      if (ask.seats.length) return;
      s.stack.pop();
      s.ask = null;
      return this.unshield(frame);
    }

    if (ask.kind === 'discard') {
      if (cards.length !== ask.n || cards.some((c) => !f.hand.includes(c)))
        return tools.reject(`Phải bỏ ${ask.n} lá`);
      s.ask = null;
      return this.toss(seat, cards);
    }

    const frame = s.stack.pop() as Frame;
    s.ask = null;
    switch (frame.t) {
      case 'need':
        if (!cards.length) return this.unmet(frame);
        this.throwIn(seat, frame.need, cards, frame.from);
        if (frame.need === 'thiem' && frame.left === 1)
          this.say({ e: 'evade', seat, from: frame.from, by: 'thiem' });
        return this.push({ ...frame, left: frame.left - 1, tried: false });
      case 'chase':
        if (!cards.length) return;
        if (!formsOf(f, cards).includes('sat')) return tools.reject('Cần một lá Sát');
        return this.play(seat, 'sat', cards, [frame.to]);
      case 'dying':
        if (!cards.length) return this.push({ ...frame, order: frame.order.slice(1) });
        this.throwIn(seat, 'dao', cards, frame.seat);
        this.blame(seat, frame.seat, -1);
        this.heal(frame.seat, 'dao');
        return this.push(frame);
      case 'take': {
        const from = this.f(frame.from);
        const card =
          reply.card === -1 && from.hand.length
            ? (from.hand[Math.floor(tools.rng() * from.hand.length)] as number)
            : reply.card;
        const open = [...gearCards(from), ...from.fates];
        if (card === undefined || (!open.includes(card) && !(reply.card === -1 && card >= 0)))
          return tools.reject('Hãy chọn một lá');
        if (frame.as === 'qua-ha') return this.toss(frame.from, [card], seat);
        this.say({
          e: 'pass',
          seat,
          from: frame.from,
          cards: [card],
          open: open.includes(card),
        });
        this.lift(frame.from, card);
        f.hand.push(card);
        return;
      }
      case 'harvest':
        if (reply.card === undefined || !s.open.includes(reply.card))
          return tools.reject('Hãy chọn một lá đang mở');
        return this.harvest(seat, reply.card);
      case 'after':
        if (!reply.yes) return;
        this.skill(seat, 'cuong-liet', [frame.from as number]);
        if (!this.judge(seat, 'cuong-liet', (c) => faceOf(c).suit !== 1)) return;
        return this.push({ t: 'pay', seat: frame.from as number, to: seat });
      case 'pay':
        if (!cards.length) return this.suffer(seat, frame.to);
        if (cards.length !== 2 || cards.some((c) => !owned.includes(c)))
          return tools.reject('Phải bỏ 2 lá');
        return this.toss(seat, cards);
      case 'suit': {
        if (reply.suit === undefined) return tools.reject('Hãy chọn một chất');
        const from = this.f(frame.from);
        const card = from.hand[Math.floor(tools.rng() * from.hand.length)] as number;
        const right = faceOf(card).suit === reply.suit;
        this.say({ e: 'judge', seat, card, for: 'phan-gian', good: right });
        this.lift(frame.from, card);
        f.hand.push(card);
        if (!right)
          this.push({ t: 'hurt', seat, from: frame.from, n: 1, by: 'phan-gian', cards: [] });
        return;
      }
      case 'stars': {
        const top = reply.top ?? [];
        const bottom = reply.bottom ?? [];
        const all = [...top, ...bottom];
        if (all.length !== frame.cards.length || frame.cards.some((c) => !all.includes(c)))
          return tools.reject('Hãy xếp đủ các lá');
        const rest = s.deck.filter((c) => !all.includes(c));
        s.deck = [...bottom, ...rest, ...top.reverse()];
        return;
      }
    }
  }

  /** A card played in answer goes straight to the pile. */
  private throwIn(seat: number, as: Kind, cards: number[], to: number) {
    if (!formsOf(this.f(seat), cards).includes(as)) this.tools.reject('Lá này không đỡ được');
    if (has(this.f(seat), 'long-dam') && faceOf(cards[0] as number).kind !== as)
      this.skill(seat, 'long-dam');
    this.say({ e: 'answer', seat, as, cards, to });
    for (const c of cards) {
      this.lift(seat, c);
      this.s.pile.push(c);
    }
  }

  // -------------------------------------------------------------------------- On one's own turn

  tryPlay(seat: number, as: Kind, cards: number[], targets: number[]) {
    const { min, max, list } = aim(this.s, seat, as, cards);
    const { reject } = this.tools;
    const picked = new Set(targets);
    if (picked.size !== targets.length || targets.some((t) => !list.includes(t)))
      reject('Không nhắm được người này');
    if (targets.length < min || targets.length > max) reject('Hãy chọn người để nhắm');
    const f = this.f(seat);
    const printed = cards.length === 1 && faceOf(cards[0] as number).kind === as;
    if (as === 'sat') {
      if (!printed && has(f, 'vo-thanh') && cards.length === 1)
        this.skill(seat, 'vo-thanh', targets);
      if (!printed && has(f, 'long-dam') && cards.length === 1)
        this.skill(seat, 'long-dam', targets);
      if (has(f, 'bao-hao') && f.slashes > 0) this.skill(seat, 'bao-hao', targets);
    }
    this.s.ask = null;
    this.play(seat, as, cards, targets);
  }

  trySkill(seat: number, skill: SkillId, cards: number[], targets: number[]) {
    const { reject } = this.tools;
    const wants = skillAim(this.s, seat, skill);
    if (!wants || !skillReady(this.s, seat, skill)) return reject('Chưa dùng được kỹ năng này');
    const [least, most] = wants.cards as [number, number];
    const { hand } = this.f(seat);
    if (new Set(cards).size !== cards.length || cards.some((c) => !hand.includes(c)))
      reject('Bài không hợp lệ');
    if (cards.length < least || cards.length > most) reject('Chưa chọn đủ bài');
    if (
      new Set(targets).size !== targets.length ||
      targets.length !== wants.targets ||
      targets.some((t) => !wants.list.includes(t))
    )
      reject('Hãy chọn đúng người');
    this.s.ask = null;
    this.useSkill(seat, skill, cards, targets);
  }

  endTurn() {
    this.s.ask = null;
    this.s.step = 'discard';
  }
}

export const freshDeck = (rng: Rng) =>
  shuffle(
    rng,
    DECK.map((_, i) => i),
  );
