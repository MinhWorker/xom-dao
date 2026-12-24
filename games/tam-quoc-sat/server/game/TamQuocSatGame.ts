/**
 * Tam Quốc Sát on the server: everyone picks a general in secret, then turns go round until one
 * side has won. `table.ts` settles what is played; the computer (`bot.ts`) plays empty seats, the
 * seat of anyone who leaves, and what a late player had to choose.
 */
import {
  type BotContext,
  type EventContext,
  Game,
  type GameContext,
  type Seat,
  type StartContext,
  shuffle,
} from '@xomdao/sdk';
import { z } from 'zod';
import { chooseGeneral, decide } from './bot.js';
import { DECK, KINDS, type Kind } from './cards.js';
import { GENERAL_IDS, type GeneralId, generalOf, SKILLS, type SkillId } from './generals.js';
import {
  type Ask,
  type Fighter,
  type Logged,
  type Options,
  type Role,
  SEATS,
  type State,
  type View,
} from './model.js';
import { refusal } from './rules.js';
import { freshDeck, type Reply, Table } from './table.js';

const card = z
  .int()
  .min(0)
  .max(DECK.length - 1);
const cards = z.array(card).max(DECK.length);
const seats = z
  .array(
    z
      .int()
      .min(0)
      .max(SEATS - 1),
  )
  .max(SEATS);
const choose = z.object({ general: z.enum(GENERAL_IDS as [GeneralId, ...GeneralId[]]) });
const play = z.object({
  as: z.enum(Object.keys(KINDS) as [Kind, ...Kind[]]),
  cards,
  targets: seats.default([]),
});
const skill = z.object({
  skill: z.enum(Object.keys(SKILLS) as [SkillId, ...SkillId[]]),
  cards: cards.default([]),
  targets: seats.default([]),
});
const answer = z.object({
  cards: cards.optional(),
  card: z
    .int()
    .min(-1)
    .max(DECK.length - 1)
    .optional(),
  yes: z.boolean().optional(),
  suit: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional(),
  all: z.boolean().optional(),
  top: cards.optional(),
  bottom: cards.optional(),
});

type Ctx = GameContext<State, Options>;
type Event<P = Record<string, never>> = EventContext<State, P, Options>;

const ROLES: Role[] = ['chua', 'phan', 'phan', 'noi'];
const refuse = (message: string): never => {
  throw new Error(message);
};

export class TamQuocSatGame extends Game<State, Options, View> {
  readonly events = { choose, play, skill, answer, end: z.object({}) };
  override secretEvents = ['choose', 'answer'];

  onStart(ctx: StartContext<Options>): State {
    const { rng, options } = ctx;
    const teams = options.mode === 'doi';
    const roles = teams ? (['do', 'xanh', 'do', 'xanh'] as Role[]) : shuffle(rng, ROLES);
    const pool = shuffle(rng, GENERAL_IDS);
    const n = options.offers;
    const fighters = roles.map(
      (role, seat): Fighter => ({
        general: null,
        offer: pool.slice(seat * n, seat * n + n),
        role,
        hp: 0,
        max: 0,
        hand: [],
        gear: { weapon: null, armor: null, far: null, near: null },
        fates: [],
        dead: false,
        slashes: 0,
        given: 0,
        used: [],
      }),
    );
    const state: State = {
      phase: 'pick',
      mode: options.mode,
      seconds: options.seconds,
      turn: teams ? Math.floor(rng() * SEATS) : roles.indexOf('chua'),
      turns: 0,
      step: 'start',
      bound: false,
      fighters,
      deck: freshDeck(rng),
      pile: [],
      table: [],
      open: [],
      stack: [],
      ask: null,
      asks: 0,
      muted: [],
      malice: Array(SEATS).fill(0),
      log: [],
      logged: 0,
      busy: 0,
      winners: [],
      staged: [],
    };
    if (n === 1) {
      const full = { ...ctx, state } as Ctx;
      return fighters.reduce(
        (s, f, seat) => pick({ ...full, state: s }, seat, f.offer[0] as GeneralId),
        state,
      );
    }
    ctx.setTimer((options.seconds + 8) * 1000, 'late');
    return state;
  }

  onChoose(ctx: Event<z.infer<typeof choose>>): State {
    const { state, player, payload, reject } = ctx;
    const f = state.fighters[player.seat] as Fighter;
    if (state.phase !== 'pick' || f.general) reject('Bạn đã chọn tướng rồi');
    if (!f.offer.includes(payload.general)) reject('Không chọn được tướng này');
    return pick(ctx, player.seat, payload.general);
  }

  onPlay(ctx: Event<z.infer<typeof play>>): State {
    const { state, player, payload, reject } = ctx;
    mine(ctx);
    const no = refusal(state, player.seat, payload.as, payload.cards);
    if (no) reject(no);
    return act(ctx, (table) =>
      table.tryPlay(player.seat, payload.as, payload.cards, payload.targets),
    );
  }

  onSkill(ctx: Event<z.infer<typeof skill>>): State {
    const { player, payload } = ctx;
    mine(ctx);
    return act(ctx, (table) =>
      table.trySkill(player.seat, payload.skill, payload.cards, payload.targets),
    );
  }

  onAnswer(ctx: Event<z.infer<typeof answer>>): State {
    return act(ctx, (table) => table.answer(ctx.player.seat, ctx.payload as Reply));
  }

  onEnd(ctx: Event): State {
    mine(ctx);
    return act(ctx, (table) => table.endTurn());
  }

  /** Time is up: no answer is a no, and what must be chosen the computer chooses. */
  onLate(ctx: Ctx): State {
    const { state } = ctx;
    if (state.phase === 'pick')
      return state.fighters.reduce(
        (s, f, seat) =>
          f.general ? s : pick({ ...ctx, state: s }, seat, chooseGeneral(s, seat, ctx.rng)),
        state,
      );
    const { ask } = state;
    if (!ask) return state;
    return act(ctx, (table) => {
      if (ask.kind === 'turn') return table.endTurn();
      for (const seat of ask.seats) {
        const free = ['need', 'chase', 'shield', 'save', 'revenge'].includes(ask.kind);
        const said = free ? {} : decide(state, seat, ctx.rng)?.payload;
        table.answer(seat, (said ?? {}) as Reply);
      }
    });
  }

  bot({ state, player, rng }: BotContext<State, Options>) {
    const { seat } = player;
    if (state.phase === 'pick') {
      if (state.fighters[seat]?.general) return null;
      return { event: 'choose', payload: { general: chooseGeneral(state, seat, rng) } };
    }
    if (!state.ask?.seats.includes(seat)) return null;
    return decide(state, seat, rng);
  }

  /** The computer waits until the table has shown what happened, then thinks for a moment. */
  botDelay({ state, rng }: BotContext<State, Options>) {
    if (state.phase === 'pick') return 900 + Math.floor(rng() * 2200);
    const quick = state.ask?.kind === 'shield' || state.ask?.kind === 'save';
    return state.busy + (quick ? 350 : 650) + Math.floor(rng() ** 2 * (quick ? 500 : 900));
  }

  view({ state }: Ctx, viewer: Seat | null): View {
    const { deck, stack: _, malice: __, muted: ___, busy: ____, logged, staged, ...rest } = state;
    const me = viewer?.seat ?? -1;
    const over = state.phase === 'over';
    const open = state.mode === 'doi' || over;
    return {
      ...rest,
      deck: deck.length,
      ask: askFor(state.ask, me),
      fighters: state.fighters.map((f, seat) => ({
        ...f,
        general: state.phase === 'pick' && seat !== me ? null : f.general,
        offer: state.phase === 'pick' && seat === me ? f.offer : [],
        role: open || seat === me || f.dead || f.role === 'chua' ? f.role : null,
        hand: seat === me ? f.hand : f.hand.map(() => -1),
      })),
      log: state.log.map((h) => seen(h, me)),
    };
  }
}

function mine({ state, player, reject }: Event<unknown>) {
  if (state.ask?.kind !== 'turn' || !state.ask.seats.includes(player.seat))
    reject('Chưa tới lượt bạn');
}

/** Who might stop a trick or save someone stays unknown, and so do the cards Quan Tinh shows. */
function askFor(ask: Ask | null, me: number): Ask | null {
  if (!ask || ask.seats.includes(me))
    return ask && { ...ask, seats: secret(ask) ? [me] : ask.seats };
  if (ask.kind === 'stars') return { ...ask, cards: [] };
  return secret(ask) ? { ...ask, seats: [] } : ask;
}
const secret = (ask: Ask) => ask.kind === 'shield' || ask.kind === 'save';

/** What a seat may know of something that happened. */
function seen(h: Logged, me: number): Logged {
  const hide = (list: number[]) => list.map(() => -1);
  if (h.e === 'draw' && h.seat !== me) return { ...h, cards: hide(h.cards) };
  if (h.e === 'pass' && !h.open && h.seat !== me && h.from !== me)
    return { ...h, cards: hide(h.cards) };
  return h;
}

/** Runs a change on the table, then sets the clock for whoever has to answer next. */
function act(ctx: Ctx, change: (table: Table) => unknown): State {
  const reject = 'reject' in ctx ? (ctx as unknown as Event).reject : refuse;
  const table = new Table(ctx.state, {
    rng: ctx.rng,
    reject,
    stat: (seat, name) => ctx.stat(ctx.players[seat]?.id ?? '', name),
  });
  change(table);
  const state = table.done();
  if (state.phase === 'over') {
    const { winners } = state;
    ctx.finish(state.fighters.map((_, seat) => (winners.includes(seat) ? 1 : winners.length + 1)));
    return state;
  }
  if (state.asks !== ctx.state.asks) {
    const most = state.ask?.kind === 'turn' ? state.seconds : Math.ceil(state.seconds * 0.6);
    ctx.setTimer(state.busy + most * 1000, 'late');
  }
  return state;
}

function pick(ctx: Ctx, seat: number, id: GeneralId): State {
  const { state } = ctx;
  const fighters = state.fighters.map((f, s) => {
    if (s !== seat) return f;
    const hp = generalOf(id).hp + (f.role === 'chua' ? 1 : 0);
    return { ...f, general: id, hp, max: hp };
  });
  if (fighters.some((f) => !f.general)) return { ...state, fighters };
  return act({ ...ctx, state: { ...state, fighters, phase: 'play' } }, (table) =>
    table.begin(state.turn),
  );
}
