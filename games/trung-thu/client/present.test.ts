import { describe, expect, it } from 'vitest';
import { type Line, REEL_TICKS, type State } from '../server/game/model.js';
import { newPond } from '../server/game/pond.js';
import { FLY_MS, REEL_MS } from './motion.js';
import { LineShow, lineAt, phaseStart } from './present.js';
import { TICK_MS } from './sync.js';

const pond = () => newPond(2, 90, () => 0.5);
const line = (over: Partial<Line> = {}): Line => ({ ...(pond().lines[0] as Line), ...over });
const kinds = (show: LineShow) => show.take().map((e) => e.kind);

/** A show that has already seen the line idle at time 0. */
function idle() {
  const show = new LineShow(0);
  show.update(line(), 0, 0);
  return show;
}

describe('phaseStart', () => {
  it('counts back from what is left of a phase, or up from what has passed', () => {
    const state = pond();
    expect(phaseStart(line({ phase: 'fly', t: 9 }), 100, state)).toBe(97);
    expect(phaseStart(line({ phase: 'reel', t: REEL_TICKS - 4 }), 100, state)).toBe(96);
    expect(phaseStart(line({ phase: 'wait', t: 30 }), 100, state)).toBe(70);
    expect(phaseStart(line({ phase: 'bite', t: 25, fish: -1 }), 100, state)).toBe(95);
  });

  it('keeps the older snapshot until the newer one has begun', () => {
    const at = (tick: number, l: Line): { tick: number; state: State } => ({
      tick,
      state: { ...pond(), lines: [l] },
    });
    const from = at(10, line({ t: 10 }));
    const to = at(12, line({ phase: 'fly', t: 11 }));
    expect(lineAt({ from, to, tick: 10.5, alpha: 0.25 }, 0)?.line.phase).toBe('idle');
    expect(lineAt({ from, to, tick: 11.2, alpha: 0.6 }, 0)).toMatchObject({ start: 11 });
  });
});

describe('LineShow', () => {
  it('says nothing about what was going on before it was first drawn', () => {
    const show = new LineShow(0);
    show.update(line({ phase: 'bite', x: 1, z: 2 }), 900, 1000);
    expect(kinds(show)).toEqual([]);
    expect(show.shown).toMatchObject({ phase: 'bite', age: 100, x: 1, z: 2 });
  });

  it('shows a cast at the tap and lands it by its own clock, once', () => {
    const show = idle();
    show.cast(2, -1, 5, 100);
    show.update(line(), 0, 150, 4);
    expect(show.shown).toMatchObject({ phase: 'fly', age: 50, x: 2, z: -1 });
    show.update(line({ phase: 'fly', x: 2, z: -1 }), 180, 300, 5);
    expect(show.shown.age).toBe(200);
    show.update(line({ phase: 'fly', x: 2, z: -1 }), 180, 100 + FLY_MS + 10, 5);
    expect(show.shown.phase).toBe('wait');
    show.update(line({ phase: 'wait', x: 2, z: -1 }), 180 + FLY_MS, 900, 5);
    expect(kinds(show)).toEqual(['cast', 'land']);
  });

  it('takes a cast back when the server refuses it', () => {
    const show = idle();
    show.cast(2, -1, 5, 100);
    show.update(line(), 0, 200, 5);
    expect(show.shown.phase).toBe('idle');
    expect(kinds(show)).toEqual(['cast']);
  });

  it('brings a catch in from the strike and counts it once', () => {
    const show = new LineShow(0);
    show.update(line({ phase: 'bite', fish: 3 }), 0, 0);
    show.pull('carp', 6, 100);
    show.update(line({ phase: 'bite', fish: 3 }), 0, 150, 5);
    show.update(line({ phase: 'reel', catch: 'carp' }), 160, 300, 6);
    expect(show.shown).toMatchObject({ phase: 'reel', what: 'carp', fish: 3, age: 200 });
    show.update(line({ phase: 'reel', catch: 'carp' }), 160, 100 + REEL_MS + 5, 6);
    show.update(line({ phase: 'reel', catch: 'carp' }), 160, 100 + REEL_MS + 20, 6);
    show.update(line({ phase: 'idle', catch: 'carp' }), 160 + REEL_MS, 1100, 6);
    expect(kinds(show)).toEqual(['strike', 'caught']);
    expect(show.shown.phase).toBe('idle');
  });

  it('lets the fish go when the strike came too late', () => {
    const show = new LineShow(0);
    show.update(line({ phase: 'bite', fish: 3 }), 0, 0);
    show.pull('carp', 6, 100);
    show.update(line({ phase: 'wait' }), 90, 200, 6);
    expect(kinds(show)).toEqual(['strike', 'miss']);
    expect(show.shown).toMatchObject({ phase: 'wait', what: null });
  });

  it('brings the line in when the Match is over, whatever the server last said', () => {
    const show = new LineShow(0);
    const waiting = line({ phase: 'wait', x: 1, z: 1 });
    show.update(waiting, 0, 0);
    show.packUp(500);
    show.update(waiting, 0, 600);
    expect(show.shown).toMatchObject({ phase: 'reel', what: null, age: 100 });
    show.update(waiting, 0, 600 + REEL_MS);
    expect(show.shown.phase).toBe('idle');
    expect(kinds(show)).toEqual([]);
  });

  it('follows another player through a cast, a bite and a miss', () => {
    const show = idle();
    show.update(line({ phase: 'fly' }), 40, 50);
    show.update(line({ phase: 'wait' }), 40 + FLY_MS, 60 + FLY_MS);
    show.update(line({ phase: 'bite', fish: 1 }), 2000, 2000 + TICK_MS);
    show.update(line({ phase: 'wait' }), 3300, 3310);
    expect(kinds(show)).toEqual(['cast', 'land', 'bite', 'miss']);
  });
});
