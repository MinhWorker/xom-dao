import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../manifest.js';
import { DECK } from '../server/game/cards.js';
import type { State, View } from '../server/game/model.js';
import { TamQuocSatGame } from '../server/game/TamQuocSatGame.js';
import {
  aimNow,
  apply,
  asked,
  type Choice,
  fresh,
  helpless,
  moveOf,
  nothing,
  promptOf,
  ready,
  tapCard,
  tapTarget,
  usable,
} from './present.js';

const ids = ['a', 'b', 'c', 'd'];
const names = (seat: number) => ids[seat] ?? '?';
const start = (seed: number, mode = 'than-phan') =>
  testGame(new TamQuocSatGame(), ids, {
    seed,
    bots: ids,
    options: optionsSchema(manifest).parse({ mode, offers: 1 }),
  });

/** What the eye can check on a view. A delayed card that is just being settled (`gone`) has left its
 * owner with no word about it yet. */
const picture = (v: View, gone: number[] = []) => ({
  turn: v.turn,
  fighters: v.fighters.map((f) => ({
    hp: f.hp,
    hand: [...f.hand].sort((a, b) => a - b),
    gear: f.gear,
    fates: f.fates.filter((c) => !gone.includes(c)).sort((a, b) => a - b),
    dead: f.dead,
    role: v.phase === 'over' ? null : f.role,
  })),
  open: v.open,
});

describe('apply', () => {
  for (const seed of [1, 2, 3, 4, 5, 6])
    it(`shows a whole Match step by step up to each view (seed ${seed})`, () => {
      const game = start(seed, seed % 2 ? 'than-phan' : 'doi');
      let shown = game.view('a') as View;
      let seen = shown.log.at(-1)?.id ?? 0;
      while (!game.result) {
        const id = ids.find((x) => game.bot(x));
        const move = id && game.bot(id);
        if (id && move) game.send(id, move.event, move.payload as object);
        else game.fireTimer();
        const next = game.view('a') as View;
        for (const h of fresh(next, seen)) shown = apply(shown, h, 0);
        // Every role is shown at the end.
        shown = { ...shown, phase: next.phase };
        expect(picture(shown, next.table)).toEqual(picture(next));
        seen = next.log.at(-1)?.id ?? seen;
        shown = next;
      }
    });
});

describe('what a player can pick', () => {
  it('leads to moves the server takes', () => {
    let tried = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const game = start(seed);
      for (let n = 0; !game.result && n < 260; n++) {
        const v = game.view('a') as View;
        const ask = asked(v, 0);
        if (ask) {
          expect(promptOf(v, 0, nothing(), names)).not.toContain('undefined');
          const choices: Choice[] = [];
          if (ask.kind === 'turn')
            for (const card of usable(v, 0, nothing())) {
              const up = tapCard(v, 0, nothing(), card);
              const { list, min } = aimNow(v, 0, up);
              choices.push(min ? tapTarget(v, 0, up, list[0] as number) : up);
            }
          else if (!helpless(v, 0)) choices.push(ready(v, 0));
          for (const choice of choices) {
            const move = moveOf(v, 0, choice);
            if (!move) {
              expect(['turn', 'need', 'chase', 'shield', 'save']).not.toContain(ask.kind);
              continue;
            }
            expect(game.error('a', move.event, move.payload), JSON.stringify(move)).toBeNull();
            tried++;
          }
        }
        const id = ids.find((x) => game.bot(x));
        const move = id && game.bot(id);
        if (id && move) game.send(id, move.event, move.payload as object);
        else game.fireTimer();
      }
    }
    expect(tried).toBeGreaterThan(60);
  });

  it('takes one card at a time, and puts it down on a second tap', () => {
    const v = {
      ...(start(1).view('a') as View),
      ask: { kind: 'turn', seats: [0] },
      turn: 0,
    } as View & Pick<State, 'ask'>;
    const sats = DECK.flatMap((c, i) => (c.kind === 'vo-trung' ? [i] : [])).slice(0, 2);
    const [one, two] = sats as [number, number];
    (v.fighters[0] as View['fighters'][number]).hand = [one, two];
    const up = tapCard(v, 0, nothing(), one);
    expect(up).toMatchObject({ cards: [one], as: 'vo-trung' });
    expect(tapCard(v, 0, up, two).cards).toEqual([two]);
    expect(tapCard(v, 0, up, one).cards).toEqual([]);
  });
});
