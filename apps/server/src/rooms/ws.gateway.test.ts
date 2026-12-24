/** The client transport against the real app: plain WebSocket + JSON on /ws. */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  defineManifest,
  type EventContext,
  Game,
  type GameContext,
  type GameManifest,
  type LeaveContext,
  type MatchResult,
  type Seat,
  type StartContext,
} from '@xomdao/sdk';
import {
  type AuthResponse,
  GAME_UPDATING,
  PROTOCOL_MISMATCH,
  PROTOCOL_VERSION,
  type RoomState,
} from '@xomdao/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { z } from 'zod';
import { AppModule } from '../app.module.js';
import { DisabledGamesService } from '../game-host/disabled-games.service.js';
import type { HostedGame } from '../game-host/game-host.types.js';
import { GAME_SERVERS } from '../game-host/games.js';
import { StatsService } from '../stats/stats.service.js';
import { GAME_MANIFESTS } from './manifests.js';

const caro = defineManifest({
  id: 'caro',
  name: 'Caro',
  tagline: 'Năm quân liền hàng.',
  minPlayers: 2,
  maxPlayers: 2,
  duration: { min: 5, max: 15 },
  status: 'wip',
  bots: true,
  island: 'co',
  focus: { x: 50, y: 50 },
});

class CaroServer extends Game<{ turn: number }> {
  readonly events = { finish: z.object({}) };
  readonly previousResults: (MatchResult | null)[] = [];

  onStart(ctx: StartContext) {
    this.previousResults.push(ctx.lastResult);
    return { turn: 0 };
  }

  onFinish(ctx: EventContext<{ turn: number }>) {
    ctx.finish([1, 2]);
    return ctx.state;
  }
}

const CARO_VERSION = 'caro-1';

const counter = defineManifest({
  ...caro,
  id: 'counter',
  name: 'Đếm',
  minPlayers: 1,
  maxPlayers: 1,
  bots: false,
});

/** A solo Game: every `add` is a point. */
class CounterServer extends Game<{ score: number }> {
  readonly seeds: (number | null)[] = [];
  readonly events = { add: z.object({}), stop: z.object({}) };

  onStart(ctx: StartContext) {
    this.seeds.push(ctx.seed);
    return (ctx.save?.data as { score: number } | undefined) ?? { score: 0 };
  }

  onStop(ctx: EventContext<{ score: number }>) {
    ctx.finish([1], { scores: [ctx.state.score] });
    return ctx.state;
  }

  onAdd(ctx: EventContext<{ score: number }>) {
    return { score: ctx.state.score + 1 };
  }

  save(ctx: { state: { score: number } }) {
    return { data: ctx.state, score: ctx.state.score };
  }
}

const open = defineManifest({ ...caro, id: 'open', name: 'Bàn mở' });

/** A Game to watch: a view says whose it is, and `play` gives the turn to the other seat. */
class OpenServer extends Game<
  { turn: number },
  undefined,
  { turn: number; viewer: string | null }
> {
  readonly events = { play: z.object({}) };

  onStart() {
    return { turn: 0 };
  }

  onPlay(ctx: EventContext<{ turn: number }>) {
    return { turn: 1 - ctx.state.turn };
  }

  onLeave(ctx: LeaveContext<{ turn: number }>) {
    ctx.finish([1, 2]);
    return ctx.state;
  }

  view(ctx: GameContext<{ turn: number }>, viewer: Seat | null) {
    return { ...ctx.state, viewer: viewer?.name ?? null };
  }
}

let app: INestApplication;
let url: string;
let httpUrl: string;
let caroServer: CaroServer;

beforeAll(async () => {
  delete process.env.DATABASE_URL;
  app = await NestFactory.create(AppModule, { logger: false });
  app.get<GameManifest[]>(GAME_MANIFESTS).splice(0, Infinity, caro);
  caroServer = new CaroServer();
  app
    .get<HostedGame[]>(GAME_SERVERS)
    .splice(0, Infinity, { manifest: caro, game: caroServer, version: CARO_VERSION });
  await app.listen(0, '127.0.0.1');
  httpUrl = await app.getUrl();
  url = httpUrl.replace('http', 'ws');
});

afterAll(async () => {
  await app.close();
});

interface Ack {
  ok: boolean;
  [key: string]: unknown;
}

/** A client: numbered requests, and every pushed event kept by name. */
async function connect() {
  const ws = new WebSocket(`${url}/ws`);
  await new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject));
  let next = 0;
  const waiting = new Map<number, (ack: Ack) => void>();
  const pushed: { event: string; data: unknown }[] = [];
  ws.on('message', (raw) => {
    const message = JSON.parse(raw.toString());
    if ('id' in message) waiting.get(message.id)?.(message.ack);
    else pushed.push(message);
  });
  const request = (event: string, data: object = {}) =>
    new Promise<Ack>((resolve) => {
      const id = ++next;
      waiting.set(id, resolve);
      ws.send(JSON.stringify({ id, event, data }));
    });
  const states = () =>
    pushed.filter((m) => m.event === 'room:state').map((m) => m.data as RoomState);
  return { ws, request, pushed, states };
}

const settle = () => new Promise((r) => setTimeout(r, 100));

describe('WebSocket transport', () => {
  it('reports the loaded Game server ids over HTTP', async () => {
    const response = await fetch(`${httpUrl}/api/games`);

    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual(['caro']);
  });

  it('refuses another protocol and requests before logging in', async () => {
    const { ws, request } = await connect();
    expect(await request('auth:guest', { protocol: PROTOCOL_VERSION - 1, name: 'Lan' })).toEqual({
      ok: false,
      error: PROTOCOL_MISMATCH,
      protocol: PROTOCOL_VERSION,
    });
    expect(await request('history:recent')).toEqual({ ok: false, error: 'unauthorized' });
    expect(await request('auth:token', { protocol: PROTOCOL_VERSION, token: 'nope' })).toEqual({
      ok: false,
      error: 'unauthorized',
    });
    ws.close();
  });

  it('lets two guests make a Room, join it by code, start a Match and see the state', async () => {
    const lan = await connect();
    const minh = await connect();
    const a = await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
    const b = await minh.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Minh' });
    expect(a).toMatchObject({ ok: true, user: { name: 'Lan' }, token: expect.any(String) });
    expect(await lan.request('session:resume')).toMatchObject({
      ok: true,
      room: null,
      balances: {},
    });

    const created = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    const code = created.roomCode as string;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    const joined = await minh.request('room:join', { roomCode: ` ${code.toLowerCase()}` });
    expect(joined).toMatchObject({ ok: true, roomCode: code });
    expect(await lan.request('match:start', { version: CARO_VERSION })).toEqual({
      ok: false,
      error: 'Chờ mọi người sẵn sàng đã',
    });
    expect(await minh.request('room:ready', { ready: true })).toEqual({ ok: true });
    const started = await lan.request('match:start', { version: CARO_VERSION });
    expect(started).toEqual({ ok: true, matchId: expect.any(String) });
    expect(await lan.request('match:ready', { matchId: started.matchId })).toEqual({ ok: true });
    expect(await minh.request('match:ready', { matchId: started.matchId })).toEqual({ ok: true });
    await settle();
    const lanId = (a.user as { id: string }).id;
    const me = (b.user as { id: string }).id;
    expect(minh.states().at(-1)).toMatchObject({
      code,
      status: 'playing',
      matchId: started.matchId,
      seats: [{ name: 'Lan' }, { id: me }],
    });
    expect(
      minh.pushed
        .filter((message) => message.event === 'match:state')
        .map((message) => (message.data as { status: string }).status),
    ).toEqual(['loading', 'loading', 'playing']);
    expect(
      (
        minh.pushed.filter((message) => message.event === 'match:state').at(-1)?.data as {
          view: unknown;
        }
      )?.view,
    ).toEqual({ turn: 0 });
    expect(await lan.request('match:move', { matchId: started.matchId, event: 'finish' })).toEqual({
      ok: true,
    });
    await settle();
    expect(
      minh.pushed
        .filter((message) => message.event === 'match:state')
        .map((message) => (message.data as { status: string }).status),
    ).toEqual(['loading', 'loading', 'playing', 'playing', 'over']);
    expect(
      (
        minh.pushed.filter((message) => message.event === 'match:state').at(-2)?.data as {
          view: unknown;
        }
      )?.view,
    ).toEqual({ turn: 0 });
    expect(
      (
        minh.pushed.filter((message) => message.event === 'match:state').at(-1)?.data as {
          outcome: string;
        }
      )?.outcome,
    ).toBe('settled');
    expect(
      (
        minh.pushed.filter((message) => message.event === 'match:state').at(-1)?.data as {
          result: { seats: { player: string; place: number }[] };
        }
      )?.result.seats,
    ).toEqual([
      { player: lanId, place: 1 },
      { player: me, place: 2 },
    ]);
    expect(minh.pushed.filter((message) => message.event === 'match:result')).toEqual([
      {
        event: 'match:result',
        data: {
          roomCode: code,
          matchId: started.matchId,
          gameId: caro.id,
          seats: [
            { player: lanId, place: 1 },
            { player: me, place: 2 },
          ],
        },
      },
    ]);
    expect((await minh.request('history:recent')).matches).toMatchObject([
      { id: started.matchId, outcome: 'loss' },
    ]);
    expect(caroServer.previousResults).toHaveLength(1);
    expect(caroServer.previousResults[0]).toBeNull();

    const rematch = await lan.request('match:start', { version: CARO_VERSION });
    const rematchId = rematch.matchId as string;
    await lan.request('match:ready', { matchId: rematchId });
    await minh.request('match:ready', { matchId: rematchId });
    await settle();
    expect(caroServer.previousResults.at(-1)).toMatchObject({
      seats: [
        { player: lanId, place: 1 },
        { player: me, place: 2 },
      ],
    });
    await lan.request('match:move', { matchId: rematchId, event: 'finish' });
    await settle();

    // Logging in again with the token puts the guest back in the Room.
    lan.ws.close();
    await settle();
    expect(minh.states().at(-1)?.seats[0]).toMatchObject({ name: 'Lan', connected: false });
    const back = await connect();
    const token = a.token as string;
    expect(await back.request('auth:token', { protocol: PROTOCOL_VERSION, token })).toMatchObject({
      ok: true,
      user: { name: 'Lan' },
    });
    expect(await back.request('session:resume')).toMatchObject({ room: { roomCode: code } });
    expect(await back.request('room:leave')).toEqual({ ok: true });
    await settle();
    expect(minh.states().at(-1)).toMatchObject({ hostId: me, seats: [null, { id: me }] });
    back.ws.close();
    minh.ws.close();
  });

  it('aborts a running Match when a player leaves a Game without a leave hook', async () => {
    const lan = await connect();
    const minh = await connect();
    await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
    await minh.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Minh' });

    const created = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    const code = created.roomCode as string;
    await minh.request('room:join', { roomCode: code });
    await minh.request('room:ready', { ready: true });
    const started = await lan.request('match:start', { version: CARO_VERSION });
    const matchId = started.matchId as string;
    await lan.request('match:ready', { matchId });
    await minh.request('match:ready', { matchId });
    await settle();

    expect(await lan.request('room:leave')).toEqual({ ok: true });
    await settle();

    const states = minh.pushed
      .filter((message) => message.event === 'match:state')
      .map((message) => message.data as { status: string; outcome?: string });
    expect(states.map(({ status }) => status)).toEqual(['loading', 'loading', 'playing', 'over']);
    expect(states[1]).toMatchObject({ readyPlayerIds: [expect.any(String)] });
    expect(states.at(-1)).toMatchObject({ status: 'over', outcome: 'aborted' });
    expect(minh.states().at(-1)).toMatchObject({ code, status: 'waiting', matchId: null });

    lan.ws.close();
    minh.ws.close();
  });

  it('replays the viewer Game snapshot when a player resumes during a Match', async () => {
    const lan = await connect();
    const minh = await connect();
    const account = await lan.request('auth:guest', {
      protocol: PROTOCOL_VERSION,
      name: 'Lan',
    });
    await minh.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Minh' });

    const created = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    await minh.request('room:join', { roomCode: created.roomCode as string });
    await minh.request('room:ready', { ready: true });
    const started = await lan.request('match:start', { version: CARO_VERSION });
    const matchId = started.matchId as string;
    await lan.request('match:ready', { matchId });
    await minh.request('match:ready', { matchId });
    await settle();

    lan.ws.close();
    await settle();
    const back = await connect();
    await back.request('auth:token', {
      protocol: PROTOCOL_VERSION,
      token: account.token as string,
    });
    expect(await back.request('session:resume')).toMatchObject({
      room: { roomCode: created.roomCode },
    });
    await settle();

    const matchState = back.pushed
      .filter((message) => message.event === 'match:state')
      .at(-1)?.data;
    await minh.request('match:move', { matchId, event: 'finish' });
    await settle();
    back.ws.close();
    minh.ws.close();

    expect(matchState).toMatchObject({
      matchId,
      status: 'playing',
      view: { turn: 0 },
    });
  });

  it('ranks everyone, or only a player and their friends', async () => {
    const people = await Promise.all(
      ['Hoa', 'Tâm', 'Vy'].map(async (name) => {
        const client = await connect();
        const reply = await client.request('auth:guest', { protocol: PROTOCOL_VERSION, name });
        return { ...client, id: (reply.user as { id: string }).id };
      }),
    );
    type Player = (typeof people)[number];
    const [hoa, tam, vy] = people as [Player, Player, Player];
    const stats = app.get(StatsService);
    for (const [i, { id }] of people.entries()) {
      for (let win = 0; win < 10 + i; win++) {
        await stats.recordMatch({
          gameId: 'caro',
          matchId: `${id} ${win}`,
          startedAt: 0,
          endedAt: 0,
          seats: [
            { id, name: id, bot: false, left: false },
            { id: 'bot', name: 'Máy', bot: true, left: false },
          ],
          result: {
            seats: [
              { player: id, place: 1 },
              { player: 'bot', place: 2 },
            ],
          },
        });
      }
    }
    await hoa.request('friends:add', { userId: tam.id });
    await vy.request('friends:add', { userId: hoa.id });

    const ids = async (friends?: boolean) =>
      (
        (await hoa.request('ranking:get', { board: 'caro', friends })).entries as {
          id: string;
        }[]
      ).map((e) => e.id);
    expect((await ids()).slice(0, 3)).toEqual([vy.id, tam.id, hoa.id]);
    expect(await ids(true)).toEqual([hoa.id]);
    await tam.request('friends:answer', { userId: hoa.id, accept: true });
    expect(await ids(true)).toEqual([tam.id, hoa.id]);
    for (const { ws } of people) ws.close();
  });

  it('refuses a Hub built against another version of the Game server', async () => {
    const lan = await connect();
    const minh = await connect();
    await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
    await minh.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Minh' });

    expect(await lan.request('room:create', { gameId: 'caro', version: 'old' })).toEqual({
      ok: false,
      error: GAME_UPDATING,
    });
    const created = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    await minh.request('room:join', { roomCode: created.roomCode as string });
    await minh.request('room:ready', { ready: true });

    expect(await lan.request('match:start', { version: 'old' })).toEqual({
      ok: false,
      error: GAME_UPDATING,
    });
    lan.ws.close();
    minh.ws.close();
  });

  it('takes a disabled Game out of the lobby and opens no Room for it', async () => {
    const games = app.get(DisabledGamesService);
    const lan = await connect();
    await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });

    await games.disable('caro');
    const listed = await (await fetch(`${httpUrl}/api/games`)).json();
    const refused = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    await games.enable('caro');
    lan.ws.close();

    expect(listed).toEqual([]);
    expect(refused).toEqual({ ok: false, error: 'Game đang tạm đóng' });
  });

  it('holds the seat of a player who drops mid-Match', async () => {
    const lan = await connect();
    const minh = await connect();
    const account = await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
    await minh.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Minh' });
    const lanId = (account.user as { id: string }).id;
    const created = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    await minh.request('room:join', { roomCode: created.roomCode as string });
    await minh.request('room:ready', { ready: true });
    const { matchId } = await lan.request('match:start', { version: CARO_VERSION });
    await lan.request('match:ready', { matchId });
    await minh.request('match:ready', { matchId });
    await settle();

    lan.ws.close();
    await settle();
    const matchStates = () =>
      minh.pushed
        .filter((message) => message.event === 'match:state')
        .map((message) => message.data as { status: string; disconnectedPlayerIds: string[] });
    expect(matchStates().at(-1)).toMatchObject({
      status: 'playing',
      disconnectedPlayerIds: [lanId],
    });
    const back = await connect();
    await back.request('auth:token', {
      protocol: PROTOCOL_VERSION,
      token: account.token as string,
    });
    await back.request('session:resume');
    await settle();
    expect(matchStates().at(-1)).toMatchObject({ status: 'playing', disconnectedPlayerIds: [] });

    await minh.request('match:move', { matchId, event: 'finish' });
    back.ws.close();
    minh.ws.close();
  });

  it('saves a solo Match on leaving and goes on from it, or starts afresh', async () => {
    const manifests = app.get<GameManifest[]>(GAME_MANIFESTS);
    const servers = app.get<HostedGame[]>(GAME_SERVERS);
    manifests.push(counter);
    servers.push({ manifest: counter, game: new CounterServer(), version: 'counter-1' });
    const an = await connect();
    await an.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'An' });
    let matchId: unknown;
    const play = async (fresh?: boolean) => {
      await an.request('room:create', { gameId: 'counter', version: 'counter-1' });
      const started = await an.request('match:start', { version: 'counter-1', fresh });
      expect(started).toMatchObject({ ok: true });
      matchId = started.matchId;
      expect(await an.request('match:ready', { matchId })).toEqual({ ok: true });
    };
    const add = async () => {
      expect(await an.request('match:move', { matchId, event: 'add', data: {} })).toMatchObject({
        ok: true,
      });
    };
    const saved = async () => {
      await an.request('room:leave');
      await settle();
      return (await an.request('save:get', { gameId: 'counter' })).save;
    };

    expect((await an.request('save:get', { gameId: 'counter' })).save).toBeNull();
    await play();
    await add();
    await add();
    expect(await saved()).toMatchObject({ score: 2 });
    await play();
    await add();
    expect(await saved()).toMatchObject({ score: 3 });
    await play(true);
    await add();
    expect(await saved()).toMatchObject({ score: 1 });

    an.ws.close();
    manifests.pop();
    servers.pop();
  });

  it("gives everyone one run a day of a Game's challenge, on one seed and its own board", async () => {
    const manifests = app.get<GameManifest[]>(GAME_MANIFESTS);
    const servers = app.get<HostedGame[]>(GAME_SERVERS);
    const daily = defineManifest({ ...counter, daily: true });
    const game = new CounterServer();
    manifests.push(daily);
    servers.push({ manifest: daily, game, version: 'counter-1' });
    const player = async (name: string) => {
      const client = await connect();
      await client.request('auth:guest', { protocol: PROTOCOL_VERSION, name });
      const start = async (data: object) => {
        await client.request('room:create', { gameId: 'counter', version: 'counter-1' });
        const started = await client.request('match:start', { version: 'counter-1', ...data });
        if (started.ok) await client.request('match:ready', { matchId: started.matchId });
        return started;
      };
      const play = async (data: object, events: string[]) => {
        const { matchId } = await start(data);
        for (const event of events) {
          await client.request('match:move', { matchId, event, payload: {} });
        }
        await settle();
      };
      const info = () => client.request('daily:get', { gameId: 'counter' });
      return { ...client, start, play, info };
    };
    const an = await player('An');
    const binh = await player('Bình');

    expect(await an.info()).toMatchObject({ ok: true, save: null, score: null });
    await an.play({}, ['add', 'add', 'add', 'add', 'add']);
    await an.request('room:leave');
    await an.play({ daily: true }, ['add', 'add']);
    expect(an.pushed.filter((m) => m.event === 'match:state').at(-1)?.data).toMatchObject({
      day: (await an.info()).day,
    });
    await an.request('room:leave');
    await settle();
    // The two runs are kept side by side.
    expect(await an.info()).toMatchObject({ save: { score: 2 }, score: null });
    expect((await an.request('save:get', { gameId: 'counter' })).save).toMatchObject({ score: 5 });
    await an.play({ daily: true }, ['add', 'stop']);
    expect(await an.info()).toMatchObject({ save: null, score: 3 });
    expect(await an.start({ daily: true })).toEqual({
      ok: false,
      error: 'Bạn đã chơi thử thách hôm nay',
    });

    await binh.play({ daily: true }, ['add', 'add', 'add', 'add', 'stop']);
    const { ranking } = (await an.info()) as unknown as {
      ranking: { entries: { name: string; value: number }[]; me: object };
    };
    expect(ranking.entries.map((e) => [e.name, e.value])).toEqual([
      ['Bình', 4],
      ['An', 3],
    ]);
    expect(ranking.me).toMatchObject({ rank: 2 });
    const [free, ...challenge] = game.seeds;
    expect(free).toBeNull();
    expect(new Set(challenge).size).toBe(1);
    expect(challenge[0]).toBeGreaterThan(0);

    // Nobody played on that day, and Caro has no challenge.
    const before = { gameId: 'counter', day: '2020-01-01' };
    expect(await an.request('daily:get', before)).toMatchObject({
      score: null,
      ranking: { entries: [], me: null },
    });
    expect(await an.request('daily:get', { ...before, day: 'x' })).toMatchObject({ ok: false });
    expect(await an.request('daily:get', { gameId: 'caro' })).toMatchObject({ ok: false });

    an.ws.close();
    binh.ws.close();
    manifests.pop();
    servers.pop();
  });

  it('shows a Match to watchers only as its Game lets them, and takes no move from them', async () => {
    const manifests = app.get<GameManifest[]>(GAME_MANIFESTS);
    const servers = app.get<HostedGame[]>(GAME_SERVERS);
    manifests.push(open);
    servers.push({ manifest: open, game: new OpenServer(), version: 'open-1', spectators: true });
    const viewsOf = (client: Awaited<ReturnType<typeof connect>>) =>
      client.pushed
        .filter((message) => message.event === 'match:state')
        .map((message) => message.data as { status: string; view?: unknown });

    for (const [gameId, version, shown] of [
      ['open', 'open-1', true],
      ['caro', CARO_VERSION, false],
    ] as const) {
      const [lan, minh, hoa] = [await connect(), await connect(), await connect()];
      await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
      await minh.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Minh' });
      await hoa.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Hoa' });
      const { roomCode } = await lan.request('room:create', { gameId, version });
      await minh.request('room:join', { roomCode });
      await minh.request('room:ready', { ready: true });
      const { matchId } = await lan.request('match:start', { version });
      await lan.request('match:ready', { matchId });
      await minh.request('match:ready', { matchId });

      expect(await hoa.request('room:join', { roomCode })).toMatchObject({ ok: true });
      await settle();
      expect(viewsOf(hoa).at(-1)).toMatchObject({ status: 'playing' });
      expect(viewsOf(hoa).at(-1)?.view).toEqual(shown ? { turn: 0, viewer: null } : undefined);
      if (shown) {
        expect(await hoa.request('match:move', { matchId, event: 'play' })).toEqual({
          ok: false,
          error: 'Bạn không ngồi ở bàn này',
        });
        await lan.request('match:move', { matchId, event: 'play' });
        await settle();
        expect(viewsOf(hoa).at(-1)?.view).toEqual({ turn: 1, viewer: null });
        expect(viewsOf(minh).at(-1)?.view).toEqual({ turn: 1, viewer: 'Minh' });
        // Watching or not, the Match goes on.
        await hoa.request('room:leave');
        await settle();
        expect(viewsOf(lan).at(-1)?.status).toBe('playing');
      }
      for (const client of [hoa, minh, lan]) {
        await client.request('room:leave');
        client.ws.close();
      }
    }
    manifests.pop();
    servers.pop();
  });

  it('answers unknown events without closing', async () => {
    const { ws, request } = await connect();
    await request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Hoa' });
    expect(await request('room:fly')).toEqual({ ok: false, error: 'Không có lệnh room:fly' });
    expect(await request('history:recent')).toEqual({ ok: true, matches: [] });
    ws.close();
  });
});

describe('emotes', () => {
  it("shows a seated player's emote to the whole Room, one at a time", async () => {
    const [lan, minh, hoa, out] = [
      await connect(),
      await connect(),
      await connect(),
      await connect(),
    ];
    const a = await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
    const lanId = (a.user as { id: string }).id;
    for (const c of [minh, hoa, out])
      await c.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Khách' });
    expect(await out.request('room:emote', { emote: 'clap' })).toMatchObject({ ok: false });
    const { roomCode } = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    await minh.request('room:join', { roomCode });
    await hoa.request('room:join', { roomCode });

    expect(await lan.request('room:emote', { emote: 'nope' })).toMatchObject({ ok: false });
    expect(await lan.request('room:emote', { emote: 'clap' })).toEqual({ ok: true });
    expect(await lan.request('room:emote', { emote: 'cry' })).toEqual({
      ok: false,
      error: 'Gửi chậm lại một chút',
    });
    expect(await hoa.request('room:emote', { emote: 'clap' })).toEqual({
      ok: false,
      error: 'Ngồi vào ghế trước đã',
    });
    expect(await minh.request('room:emote', { emote: 'laugh' })).toEqual({ ok: true });
    await settle();

    const emotes = (c: typeof lan) =>
      c.pushed.filter((m) => m.event === 'room:emote').map((m) => m.data);
    const expected = [
      { roomCode, playerId: lanId, emote: 'clap' },
      { roomCode, playerId: expect.any(String), emote: 'laugh' },
    ];
    for (const c of [lan, minh, hoa]) expect(emotes(c)).toEqual(expected);
    expect(emotes(out)).toEqual([]);
    for (const c of [lan, minh, hoa, out]) c.ws.close();
  });
});

describe('Bạn bè over the socket', () => {
  it('asks, accepts, chats and invites, pushing each change to the other side', async () => {
    const lan = await connect();
    const minh = await connect();
    const a = await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
    const b = await minh.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Minh' });
    const lanUser = a.user as { id: string; username: string };
    const minhUser = b.user as { id: string; username: string };
    expect(await lan.request('friends:add', { username: minhUser.username })).toMatchObject({
      ok: true,
      friends: [{ id: minhUser.id, state: 'outgoing' }],
    });
    await settle();
    const asked = minh.pushed.filter((m) => m.event === 'friends:changed').at(-1);
    expect(asked?.data).toMatchObject({ friends: [{ id: lanUser.id, state: 'incoming' }] });
    expect(
      await minh.request('friends:answer', { userId: lanUser.id, accept: true }),
    ).toMatchObject({ friends: [{ id: lanUser.id, state: 'friend', online: true }] });

    const sent = await lan.request('chat:send', { userId: minhUser.id, text: 'Chơi không?' });
    expect(sent).toMatchObject({ ok: true, message: { text: 'Chơi không?' } });
    await settle();
    expect(minh.pushed.some((m) => m.event === 'chat:message')).toBe(true);
    expect(await minh.request('chat:history', { userId: lanUser.id })).toMatchObject({
      messages: [{ from: lanUser.id, text: 'Chơi không?' }],
    });

    expect(await lan.request('friends:invite', { userId: minhUser.id })).toMatchObject({
      ok: false,
      error: 'Bạn chưa ở trong phòng nào',
    });
    const room = await lan.request('room:create', { gameId: 'caro', version: CARO_VERSION });
    expect(await lan.request('friends:invite', { userId: minhUser.id })).toEqual({ ok: true });
    await settle();
    const invite = minh.pushed.find((m) => m.event === 'room:invite');
    expect(invite?.data).toMatchObject({ fromId: lanUser.id, roomCode: room.roomCode });
    // Lan going into a room reaches Minh's list a moment later.
    await new Promise((r) => setTimeout(r, 400));
    const moved = minh.pushed.filter((m) => m.event === 'friends:changed').at(-1);
    expect(moved?.data).toMatchObject({
      friends: [{ id: lanUser.id, gameId: 'caro', roomCode: room.roomCode }],
    });
    lan.ws.close();
    minh.ws.close();
  });
});

describe('an invite link', () => {
  const api = (path: string, body?: object) =>
    fetch(`${httpUrl}/api/${path}`, {
      ...(body && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });

  it('shows the Room, lets a guest in by name and keeps their seat when they claim it', async () => {
    const lan = await connect();
    await lan.request('auth:guest', { protocol: PROTOCOL_VERSION, name: 'Lan' });
    const { roomCode } = await lan.request('room:create', {
      gameId: 'caro',
      version: CARO_VERSION,
    });
    expect(await (await api(`rooms/${String(roomCode).toLowerCase()}`)).json()).toMatchObject({
      room: { code: roomCode, gameId: 'caro', host: { name: 'Lan' }, seated: 1, seats: 2 },
    });
    expect(await (await api('rooms/0000')).json()).toEqual({ room: null });

    const refused = await api('auth/guest', { name: ' ' });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ message: 'Bạn cần nhập tên' });
    const { token, user } = (await (
      await api('auth/guest', { name: 'Mai' })
    ).json()) as AuthResponse;
    expect(user).toMatchObject({ name: 'Mai', guest: true });

    const mai = await connect();
    await mai.request('auth:token', { protocol: PROTOCOL_VERSION, token });
    expect(await mai.request('room:join', { roomCode })).toMatchObject({ ok: true });
    const username = `mai${Date.now().toString(36)}`;
    expect(await mai.request('account:claim', { username, password: 'secret1' })).toMatchObject({
      ok: true,
      user: { id: user.id, username, name: 'Mai' },
    });
    expect(await mai.request('session:resume')).toMatchObject({ room: { roomCode } });
    lan.ws.close();
    mai.ws.close();
  });
});

describe('passwords over the socket', () => {
  const post = (path: string, body: object, ip: string) =>
    fetch(`${httpUrl}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify(body),
    });

  it('changes the password, keeping this device and closing the others', async () => {
    const username = `doi${Date.now().toString(36)}`;
    const account = { username, password: 'secret1', name: 'Đổi', avatar: 'boy' };
    const { token } = (await (await post('register', account, '1.1.1.1')).json()) as {
      token: string;
    };
    const login = { protocol: PROTOCOL_VERSION };
    const here = await connect();
    const tab = await connect();
    const phone = await connect();
    await here.request('auth:token', { ...login, token });
    await tab.request('auth:token', { ...login, token });
    const { token: phoneToken } = await phone.request('auth:login', { ...login, ...account });
    const gone = new Promise((resolve) => phone.ws.once('close', resolve));
    const change = { current: 'secret1', next: 'secret2' };
    expect(await here.request('account:password', change)).toEqual({ ok: true });
    await gone;
    expect(await here.request('history:recent')).toMatchObject({ ok: true });
    expect(await tab.request('history:recent')).toMatchObject({ ok: true });
    const back = await connect();
    expect(await back.request('auth:token', { ...login, token: phoneToken })).toEqual({
      ok: false,
      error: 'unauthorized',
    });
    for (const { ws } of [here, tab, back]) ws.close();
  });

  it('answers 429 after too many wrong passwords from one address', async () => {
    const wrong = { username: 'nobody', password: 'wrong1' };
    for (let i = 0; i < 5; i++) expect((await post('login', wrong, '2.2.2.2')).status).toBe(400);
    const refused = await post('login', wrong, '2.2.2.2');
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({
      message: 'Sai mật khẩu quá nhiều lần, thử lại sau 1 phút',
    });
    expect((await post('login', wrong, '3.3.3.3')).status).toBe(400);
  });
});
