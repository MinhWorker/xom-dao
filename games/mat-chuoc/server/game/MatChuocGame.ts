/**
 * Mạt Chược on the server: a Match of a few hands. The seat on turn draws, may win or cống, and
 * discards; then whoever can take the discard answers (`claim` or `pass`) in secret, and the
 * strongest claim gets it: ù, then phỗng and cống, then ăn; of two ù, the next in turn.
 * The computer plays empty seats and the seat of anyone who leaves.
 *
 * Timers pace it: `begin` after the deal, `turn-over` and `claim-over` when time is up, and
 * `next-hand` (or `finish`) once the result has been on screen.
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
import { chooseClaim, rankDiscards, type Sight, wantsKong } from './bot.js';
import {
  type Claim,
  type Claims,
  claimSeconds,
  DEAL_MS,
  type HandResult,
  LAST_SHOW_MS,
  type Meld,
  type Options,
  SEATS,
  SHOW_MS,
  type State,
  seatWind,
  type View,
} from './model.js';
import { payments, scoreHand } from './scoring.js';
import {
  allTiles,
  EAST,
  isFlower,
  type Kind,
  kindOf,
  sortTiles,
  TILES,
  type Tile,
} from './tiles.js';

const tile = z
  .int()
  .min(0)
  .max(TILES - 1);
const discard = z.object({ tile });
const kong = z.object({ kind: z.int().min(0).max(33) });
const claim = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['win', 'pong', 'kong']) }),
  z.object({ type: z.literal('chow'), tiles: z.tuple([tile, tile]) }),
]);

type Ctx = GameContext<State, Options>;
type Event<P = Record<string, never>> = EventContext<State, P, Options>;

const swap = <T>(list: readonly T[], at: number, value: T) =>
  list.map((x, i) => (i === at ? value : x));

export class MatChuocGame extends Game<State, Options, View> {
  readonly events = {
    discard,
    kong,
    win: z.object({}),
    claim,
    pass: z.object({}),
    next: z.object({}),
  };
  /** Nobody learns who thinks about a discard, or for how long. */
  override secretEvents = ['claim', 'pass'];

  onStart(ctx: StartContext<Options>): State {
    const empty: State = {
      hand: 0,
      hands: ctx.options.hands,
      seconds: ctx.options.seconds,
      minFan: ctx.options.minFan,
      phase: 'deal',
      dealer: Math.floor(ctx.rng() * SEATS),
      wind: 0,
      turn: 0,
      wall: [],
      racks: [],
      drawn: null,
      afterKong: false,
      melds: [],
      flowers: [],
      discards: [],
      last: null,
      claims: null,
      points: Array(SEATS).fill(0),
      results: [],
      ready: Array(SEATS).fill(false),
      step: 0,
    };
    return deal({ ...ctx, state: empty } as Ctx, empty);
  }

  /** The deal is over: the dealer plays first. */
  onBegin(ctx: Ctx): State {
    return startTurn(ctx, ctx.state);
  }

  onDiscard(ctx: Event<z.infer<typeof discard>>): State {
    const { state, player, payload, reject } = ctx;
    if (state.phase !== 'turn' || state.turn !== player.seat) reject('Chưa tới lượt bạn');
    if (!state.racks[player.seat]?.includes(payload.tile)) reject('Bạn không có quân này');
    return throwTile(ctx, state, payload.tile);
  }

  /** A cống on one's own turn: four in the hand, or the fourth onto a phỗng. */
  onKong(ctx: Event<z.infer<typeof kong>>): State {
    const { state, player, payload, reject } = ctx;
    const { seat } = player;
    if (state.phase !== 'turn' || state.turn !== seat) reject('Chưa tới lượt bạn');
    if (!ownKongs(state, seat).includes(payload.kind)) reject('Bạn chưa cống được');
    const rack = state.racks[seat] as Tile[];
    const melds = state.melds[seat] as Meld[];
    const used = rack.filter((t) => kindOf(t) === payload.kind);
    const base: State = {
      ...state,
      racks: swap(
        state.racks,
        seat,
        rack.filter((t) => !used.includes(t)),
      ),
      drawn: null,
      last: null,
      step: state.step + 1,
    };
    ctx.stat(player.id, 'cong');
    if (used.length === 4) {
      const meld: Meld = { type: 'kong', tiles: used, from: null, taken: null, hidden: true };
      return draw(ctx, { ...base, melds: swap(state.melds, seat, [...melds, meld]) }, seat, true);
    }
    const added = used[0] as Tile;
    const next = {
      ...base,
      melds: swap(
        state.melds,
        seat,
        melds.map((m) =>
          m.type === 'pong' && kindOf(m.tiles[0] as Tile) === payload.kind
            ? { ...m, type: 'kong' as const, tiles: sortTiles([...m.tiles, added]) }
            : m,
        ),
      ),
    };
    return offer(ctx, next, added, seat, true) ?? draw(ctx, next, seat, true);
  }

  /** Ù with the tile just drawn. */
  onWin(ctx: Event): State {
    const { state, player, reject } = ctx;
    if (state.phase !== 'turn' || state.turn !== player.seat) reject('Chưa tới lượt bạn');
    if (!selfWin(state, player.seat)) reject('Bài chưa ù được');
    return settle(ctx, state, player.seat, null, state.drawn as Tile, false);
  }

  onClaim(ctx: Event<z.infer<typeof claim>>): State {
    const { player, payload, reject } = ctx;
    const options = open(ctx);
    const wanted = payload as Claim;
    const choice = options.find(
      (o) =>
        o.type === wanted.type &&
        (o.type !== 'chow' ||
          (wanted.type === 'chow' &&
            sortTiles(o.tiles).map(kindOf).join() === sortTiles(wanted.tiles).map(kindOf).join() &&
            wanted.tiles.every((t) => ctx.state.racks[player.seat]?.includes(t)))),
    );
    if (!choice) reject('Bạn không lấy quân này được');
    return answer(ctx, player.seat, wanted);
  }

  onPass(ctx: Event): State {
    open(ctx);
    return answer(ctx, ctx.player.seat, null);
  }

  /** "Ván tiếp": the next hand is dealt once every person at the table wants it. */
  onNext(ctx: Event): State {
    const { state, player, players, reject } = ctx;
    if (state.phase !== 'show' || state.hand >= state.hands) reject('Chưa hết ván');
    const ready = swap(state.ready, player.seat, true);
    if (players.every((p) => p.bot || p.left || ready[p.seat])) return deal(ctx, state);
    return { ...state, ready, step: state.step + 1 };
  }

  /** Time's up on a turn: the tile just drawn goes, or the least useful one. */
  onTurnOver(ctx: Ctx): State {
    const { state } = ctx;
    if (state.phase !== 'turn') return state;
    const pick = state.drawn ?? rankDiscards(sight(state, state.turn))[0]?.tile;
    return throwTile(ctx, state, pick as Tile);
  }

  /** Time's up on a discard: whoever hasn't answered passes. */
  onClaimOver(ctx: Ctx): State {
    const { state } = ctx;
    if (!state.claims) return state;
    const answers = state.claims.answers.map((a) => (a === undefined ? null : a));
    return resolve(ctx, { ...state, claims: { ...state.claims, answers } });
  }

  onNextHand(ctx: Ctx): State {
    return deal(ctx, ctx.state);
  }

  onFinish(ctx: Ctx): State {
    const { points } = ctx.state;
    ctx.finish(
      points.map((p) => 1 + points.filter((q) => q > p).length),
      { scores: points },
    );
    return { ...ctx.state, phase: 'over', step: ctx.state.step + 1 };
  }

  bot({ state, player }: BotContext<State, Options>) {
    const { seat } = player;
    if (state.phase === 'claim' && state.claims) {
      const { options, answers, tile: thrown } = state.claims;
      if (!options[seat]?.length || answers[seat] !== undefined) return null;
      const choice = chooseClaim(sight(state, seat), thrown, options[seat] as Claim[]);
      return choice ? { event: 'claim', payload: choice } : { event: 'pass' };
    }
    if (state.phase !== 'turn' || state.turn !== seat) return null;
    if (selfWin(state, seat)) return { event: 'win' };
    const seen = sight(state, seat);
    const kind = ownKongs(state, seat).find((k) => wantsKong(seen, k));
    if (kind !== undefined) return { event: 'kong', payload: { kind } };
    return { event: 'discard', payload: { tile: rankDiscards(seen)[0]?.tile } };
  }

  /** The computer takes a moment over its discard, and a shorter one over someone else's. */
  botDelay({ state, rng, player }: BotContext<State, Options>) {
    if (state.phase === 'claim') return 450 + Math.floor(rng() * 450);
    const melded = state.drawn === null && state.melds[player.seat]?.length ? 350 : 0;
    return 850 + melded + Math.floor(rng() ** 2 * 1100);
  }

  view({ state }: Ctx, viewer: Seat | null): View {
    const { racks, wall, claims, drawn, ...rest } = state;
    const seat = viewer?.seat ?? -1;
    const mine = claims && claims.answers[seat] === undefined ? (claims.options[seat] ?? []) : [];
    return {
      ...rest,
      rack: racks[seat] ?? [],
      counts: racks.map((r) => r.length),
      wall: wall.length,
      drawn: state.turn === seat ? drawn : null,
      drew: drawn !== null,
      claims: mine.length ? mine : null,
      canWin: state.phase === 'turn' && state.turn === seat && !!selfWin(state, seat),
    };
  }
}

/** What a seat sees of the table, for the computer. */
function sight(state: State, seat: number): Sight {
  return {
    seat,
    rack: state.racks[seat] ?? [],
    melds: state.melds,
    discards: state.discards,
    flowers: state.flowers[seat] ?? [],
    wall: state.wall.length,
    seatWind: seatWind(seat, state.dealer),
    roundWind: state.wind,
    minFan: state.minFan,
  };
}

/** Takes the next tile for a seat, setting flowers aside for new tiles from the wall's end. */
function take(state: State, seat: number, fromEnd: boolean): Tile | null {
  let end = fromEnd;
  for (;;) {
    const t = end ? state.wall.pop() : state.wall.shift();
    if (t === undefined) return null;
    if (!isFlower(t)) return t;
    (state.flowers[seat] as Tile[]).push(t);
    end = true;
  }
}

/** A copy whose wall and flowers may be changed. */
const loose = (state: State): State => ({
  ...state,
  wall: [...state.wall],
  flowers: state.flowers.map((f) => [...f]),
});

/** Shuffles and deals 13 tiles to everyone and 14 to the dealer; the deal passes on each hand. */
function deal(ctx: Ctx, state: State): State {
  const hand = state.hand + 1;
  const dealer = hand === 1 ? state.dealer : (state.dealer + 1) % SEATS;
  const next = loose({
    ...state,
    hand,
    phase: 'deal',
    dealer,
    wind: Math.floor((hand - 1) / SEATS) % 4,
    turn: dealer,
    wall: shuffle(ctx.rng, allTiles()),
    flowers: Array.from({ length: SEATS }, () => []),
    melds: Array.from({ length: SEATS }, () => []),
    discards: Array.from({ length: SEATS }, () => []),
    drawn: null,
    afterKong: false,
    last: null,
    claims: null,
    ready: Array(SEATS).fill(false),
    step: state.step + 1,
  });
  next.racks = Array.from({ length: SEATS }, (_, i) => i).map((s) =>
    sortTiles(Array.from({ length: 13 }, () => take(next, s, false) as Tile)),
  );
  next.drawn = take(next, dealer, false);
  next.racks[dealer] = sortTiles([...(next.racks[dealer] as Tile[]), next.drawn as Tile]);
  ctx.setTimer(DEAL_MS, 'begin');
  return next;
}

/** `turn` thinks, against the clock. */
function startTurn(ctx: Ctx, state: State): State {
  ctx.setTimer(state.seconds * 1000, 'turn-over');
  return { ...state, phase: 'turn', claims: null, step: state.step + 1 };
}

/** A seat draws and plays; with an empty wall nobody has won. */
function draw(ctx: Ctx, state: State, seat: number, afterKong = false): State {
  const next = loose(state);
  const t = take(next, seat, afterKong);
  if (t === null) return wallOut(ctx, next);
  return startTurn(ctx, {
    ...next,
    turn: seat,
    drawn: t,
    afterKong,
    racks: swap(next.racks, seat, sortTiles([...(next.racks[seat] as Tile[]), t])),
  });
}

function throwTile(ctx: Ctx, state: State, thrown: Tile): State {
  const seat = state.turn;
  const next: State = {
    ...state,
    racks: swap(
      state.racks,
      seat,
      (state.racks[seat] as Tile[]).filter((t) => t !== thrown),
    ),
    discards: swap(state.discards, seat, [...(state.discards[seat] as Tile[]), thrown]),
    drawn: null,
    afterKong: false,
    last: { seat, tile: thrown },
    step: state.step + 1,
  };
  return offer(ctx, next, thrown, seat, false) ?? draw(ctx, next, (seat + 1) % SEATS);
}

/** Lets the others claim a tile; null when nobody can. */
function offer(ctx: Ctx, state: State, t: Tile, from: number, robbing: boolean): State | null {
  const options = state.racks.map((_, s) => claimsOf(state, s, t, from, robbing));
  if (options.every((o) => !o.length)) return null;
  const answers = options.map((o) => (o.length ? undefined : null));
  ctx.setTimer(claimSeconds(state.seconds) * 1000, 'claim-over');
  return { ...state, phase: 'claim', claims: { tile: t, from, robbing, options, answers } };
}

/** What a seat may do with a tile someone else discarded (or adds to a phỗng, `robbing`). */
export function claimsOf(
  state: State,
  seat: number,
  t: Tile,
  from: number,
  robbing: boolean,
): Claim[] {
  if (seat === from) return [];
  const rack = state.racks[seat] as Tile[];
  const kind = kindOf(t);
  const out: Claim[] = [];
  if (scoreWin(state, seat, t, from, robbing)) out.push({ type: 'win' });
  if (robbing || !state.wall.length) return out;
  const same = rack.filter((x) => kindOf(x) === kind).length;
  if (same >= 3) out.push({ type: 'kong' });
  if (same >= 2) out.push({ type: 'pong' });
  if (kind < EAST && seat === (from + 1) % SEATS) {
    const first = (k: Kind) => rack.find((x) => kindOf(x) === k);
    const rank = kind % 9;
    for (const [a, b] of [
      [-2, -1],
      [-1, 1],
      [1, 2],
    ] as const) {
      if (rank + a < 0 || rank + b > 8) continue;
      const x = first(kind + a);
      const y = first(kind + b);
      if (x !== undefined && y !== undefined) out.push({ type: 'chow', tiles: [x, y] });
    }
  }
  return out;
}

/** The kinds a seat may cống on its turn. */
export function ownKongs(state: Pick<State, 'racks' | 'melds' | 'drawn' | 'wall'>, seat: number) {
  const rack = state.racks[seat] ?? [];
  if (state.drawn === null || !state.wall.length) return [];
  return [...new Set(rack.map(kindOf))].filter(
    (k) =>
      rack.filter((t) => kindOf(t) === k).length === 4 ||
      state.melds[seat]?.some((m) => m.type === 'pong' && kindOf(m.tiles[0] as Tile) === k),
  );
}

/** The open claims of the player of an event, or a refusal. */
function open({ state, player, reject }: Event<unknown>): Claim[] {
  const { claims } = state;
  if (!claims?.options[player.seat]?.length) reject('Không có quân nào để lấy');
  if ((claims as Claims).answers[player.seat] !== undefined) reject('Bạn đã chọn rồi');
  return (claims as Claims).options[player.seat] as Claim[];
}

/** How strong a claim is; nearer in turn order wins a tie. */
const strength = (c: Claim, seat: number, from: number) =>
  ({ win: 30, kong: 20, pong: 20, chow: 10 })[c.type] - ((seat - from + SEATS) % SEATS);

function answer(ctx: Ctx, seat: number, choice: Claim | null): State {
  const { state } = ctx;
  const claims = state.claims as Claims;
  return resolve(ctx, {
    ...state,
    claims: { ...claims, answers: swap(claims.answers, seat, choice) },
  });
}

/** Gives the tile to the strongest claim once nobody still thinking could beat it. */
function resolve(ctx: Ctx, state: State): State {
  const claims = state.claims as Claims;
  const { from, options, answers, tile: t, robbing } = claims;
  let best = -1;
  let top = 0;
  let pending = 0;
  for (const [seat, a] of answers.entries()) {
    if (a === undefined)
      for (const o of options[seat] as Claim[])
        pending = Math.max(pending, strength(o, seat, from));
    else if (a && strength(a, seat, from) > top) {
      top = strength(a, seat, from);
      best = seat;
    }
  }
  if (pending > top) return { ...state, step: state.step + 1 };
  const choice = answers[best];
  if (!choice) {
    const next = { ...state, claims: null, step: state.step + 1 };
    return robbing ? draw(ctx, next, from, true) : draw(ctx, next, (from + 1) % SEATS);
  }
  if (choice.type === 'win') return settle(ctx, state, best, from, t, robbing);
  const rack = state.racks[best] as Tile[];
  const used =
    choice.type === 'chow'
      ? choice.tiles
      : rack.filter((x) => kindOf(x) === kindOf(t)).slice(0, choice.type === 'kong' ? 3 : 2);
  const meld: Meld = {
    type: choice.type,
    tiles: sortTiles([...used, t]),
    from,
    taken: t,
    hidden: false,
  };
  const id = ctx.players[best]?.id ?? '';
  if (choice.type === 'kong') ctx.stat(id, 'cong');
  const next: State = {
    ...state,
    claims: null,
    turn: best,
    drawn: null,
    last: null,
    racks: swap(
      state.racks,
      best,
      rack.filter((x) => !used.includes(x)),
    ),
    melds: swap(state.melds, best, [...(state.melds[best] as Meld[]), meld]),
    discards: swap(
      state.discards,
      from,
      (state.discards[from] as Tile[]).filter((x) => x !== t),
    ),
    step: state.step + 1,
  };
  return choice.type === 'kong' ? draw(ctx, next, best, true) : startTurn(ctx, next);
}

/** What a seat would win with a tile, null if it can't (or is short of the Room's phán). */
export function scoreWin(
  state: State,
  seat: number,
  t: Tile,
  from: number | null,
  robbed: boolean,
) {
  const rack = state.racks[seat] as Tile[];
  const thrown = state.discards.reduce((n, d) => n + d.length, 0);
  const untouched = state.melds.every((m) => !m.length);
  const score = scoreHand({
    hand: from === null ? rack : [...rack, t],
    melds: state.melds[seat] as Meld[],
    flowers: state.flowers[seat] as Tile[],
    tile: t,
    selfDraw: from === null,
    seatWind: seatWind(seat, state.dealer),
    roundWind: state.wind,
    last: !state.wall.length,
    afterKong: from === null && state.afterKong,
    robbed,
    first: !untouched
      ? null
      : from === null && thrown === 0
        ? 'heaven'
        : from === state.dealer && thrown === 1
          ? 'earth'
          : null,
  });
  return score && score.total >= state.minFan ? score : null;
}

const selfWin = (state: State, seat: number) =>
  state.drawn === null ? null : scoreWin(state, seat, state.drawn, null, false);

/** A hand is won: it is shown and paid for. */
function settle(
  ctx: Ctx,
  state: State,
  winner: number,
  from: number | null,
  t: Tile,
  robbing: boolean,
): State {
  const score = scoreWin(state, winner, t, from, robbing);
  if (!score) throw new Error('A hand that has not won was settled');
  const id = ctx.players[winner]?.id ?? '';
  ctx.stat(id, 'u');
  if (from === null) ctx.stat(id, 'tu-boc');
  if (score.fans.some((f) => f.fan >= 10)) ctx.stat(id, 'u-man');
  const racks =
    from === null
      ? state.racks
      : swap(state.racks, winner, sortTiles([...(state.racks[winner] as Tile[]), t]));
  // The tile leaves where it lay: the discards, or the cống it was being added to.
  const discards =
    from === null || robbing
      ? state.discards
      : swap(
          state.discards,
          from,
          (state.discards[from] as Tile[]).filter((x) => x !== t),
        );
  const melds =
    robbing && from !== null
      ? swap(
          state.melds,
          from,
          (state.melds[from] as Meld[]).map((m) =>
            m.tiles.includes(t)
              ? { ...m, type: 'pong' as const, tiles: m.tiles.filter((x) => x !== t) }
              : m,
          ),
        )
      : state.melds;
  return showHand(
    ctx,
    { ...state, racks, discards, melds },
    {
      winner,
      from,
      tile: t,
      ...score,
      points: payments(score.total, winner, from, SEATS),
      hands: racks,
    },
  );
}

const wallOut = (ctx: Ctx, state: State) =>
  showHand(ctx, state, {
    winner: -1,
    from: null,
    tile: null,
    fans: [],
    total: 0,
    points: Array(SEATS).fill(0),
    hands: state.racks,
  });

function showHand(ctx: Ctx, state: State, result: HandResult): State {
  if (state.hand >= state.hands) ctx.setTimer(LAST_SHOW_MS, 'finish');
  else ctx.setTimer(SHOW_MS, 'next-hand');
  return {
    ...state,
    phase: 'show',
    claims: null,
    drawn: null,
    points: state.points.map((p, s) => p + (result.points[s] as number)),
    results: [...state.results, result],
    step: state.step + 1,
  };
}
