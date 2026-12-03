import { describe, expect, it } from 'vitest';
import {
  blastCells,
  bombFor,
  burn,
  explosionTimes,
  newArena,
  pickUp,
  placeBomb,
  placesOf,
  shrink,
  useSkill,
} from './arena.js';
import {
  BOMB_DAMAGE,
  type Cell,
  FIRE_DAMAGE,
  FREEZE_TICKS,
  FUSE_TICKS,
  GUST_DAMAGE,
  type Player,
  ringAt,
  STUN_TICKS,
  type State,
  ZAP_DAMAGE,
} from './model.js';

/** An open garden (pillars only) with the fight on from tick 0. */
function open(seats = 2, teams = false): State {
  const state = newArena(seats, teams, () => 1);
  state.rows = state.rows.map((row) => row.replaceAll('c', '.'));
  state.phase = 'fight';
  return state;
}

const at = (p: Player | undefined, x: number, y: number) => {
  if (!p) throw new Error('no player');
  p.x = x + 0.5;
  p.y = y + 0.5;
  return p;
};
const key = (cells: Cell[]) => cells.map((c) => `${c.x},${c.y}`).sort();
const fuse = (state: State, ticks = FUSE_TICKS) => {
  for (let t = 1; t <= ticks; t++) burn(state, t, () => 0.99);
};

describe('the garden', () => {
  it('shapes a plain bomb as a cross stopped by pillars and crates', () => {
    const state = open();
    state.rows[2] = 'cc.........';
    const me = at(state.players[0], 2, 2);
    const cells = blastCells(state.rows, bombFor(me, { x: 2, y: 2 }));
    expect(key(cells)).toEqual(
      key([
        { x: 2, y: 2 },
        { x: 1, y: 2 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
        { x: 2, y: 1 },
        { x: 2, y: 0 },
        { x: 2, y: 3 },
        { x: 2, y: 4 },
      ]),
    );
  });

  it('lays water in three lines and lightning in one long line', () => {
    const state = open();
    const me = at(state.players[0], 4, 4);
    me.boost = 10;
    me.facing = 'right';
    me.element = 'water';
    const water = blastCells(state.rows, bombFor(me, { x: 4, y: 4 }));
    expect(water.filter((c) => c.y === 4)).toHaveLength(5);
    expect(water.filter((c) => c.y === 3).length).toBeLessThan(5);
    expect(water.filter((c) => c.y === 5).length).toBeGreaterThan(0);
    me.element = 'lightning';
    const bolt = blastCells(state.rows, bombFor(me, { x: 4, y: 4 }));
    expect(bolt.every((c) => c.y === 4)).toBe(true);
    expect(bolt).toHaveLength(10);
  });

  it('adds range and damage to a fire bomb', () => {
    const state = open();
    const me = at(state.players[0], 0, 0);
    me.element = 'fire';
    useSkill(state, me, 0);
    placeBomb(state, me);
    expect(state.bombs[0]).toMatchObject({ kind: 'fire', range: 3 });
    at(me, 0, 3);
    fuse(state);
    expect(me.hp).toBe(100 - BOMB_DAMAGE - FIRE_DAMAGE);
  });

  it('stuns with lightning and jumps to one more enemy nearby', () => {
    const state = open(3);
    const me = at(state.players[0], 4, 0);
    me.element = 'lightning';
    me.facing = 'down';
    useSkill(state, me, 0);
    placeBomb(state, me);
    at(me, 0, 0);
    const hit = at(state.players[1], 4, 5);
    const near = at(state.players[2], 6, 0);
    fuse(state);
    expect(hit).toMatchObject({ hp: 100 - BOMB_DAMAGE });
    expect(hit.stunned).toBeGreaterThan(STUN_TICKS - 15);
    expect(near.hp).toBe(100 - ZAP_DAMAGE);
    expect(state.zaps).toHaveLength(1);
  });

  it('freezes enemies and bombs in the frost, which delays the bomb', () => {
    const state = open();
    const me = at(state.players[0], 4, 4);
    const foe = at(state.players[1], 4, 2);
    me.element = 'ice';
    foe.move = 'down';
    placeBomb(state, foe);
    useSkill(state, me, 0);
    expect(foe).toMatchObject({ frozen: FREEZE_TICKS, move: 'none' });
    expect(explosionTimes(state.rows, state.bombs)).toEqual([FUSE_TICKS + FREEZE_TICKS]);
  });

  it('pushes a bomb and hurts and knocks back an enemy with the gust', () => {
    const state = open();
    const me = at(state.players[0], 0, 4);
    me.element = 'wind';
    me.facing = 'right';
    const foe = at(state.players[1], 2, 4);
    state.bombs.push({ ...bombFor(foe, { x: 1, y: 4 }, 9), free: [] });
    useSkill(state, me, 0);
    expect(state.bombs[0]).toMatchObject({ x: 1 });
    expect(foe).toMatchObject({ hp: 100 - GUST_DAMAGE, x: 3.5 });
    useSkill(state, me, 0);
    expect(foe.hp).toBe(100 - GUST_DAMAGE);
  });

  it('spares a teammate but not the bomber', () => {
    const state = open(4, true);
    const me = at(state.players[0], 4, 4);
    placeBomb(state, me);
    const mate = at(state.players[2], 4, 3);
    const foe = at(state.players[1], 5, 4);
    fuse(state);
    expect([me.hp, mate.hp, foe.hp]).toEqual([65, 100, 65]);
  });

  it('chains bombs and drops pickups from crates, which a later blast destroys', () => {
    const state = open();
    state.rows[0] = '...c.......';
    const me = at(state.players[0], 0, 0);
    placeBomb(state, me);
    at(me, 2, 0);
    placeBomb(state, me);
    at(me, 0, 4);
    expect(explosionTimes(state.rows, state.bombs)).toEqual([FUSE_TICKS, FUSE_TICKS]);
    fuse(state, FUSE_TICKS);
    expect(state.rows[0]?.[3]).toBe('.');
    expect(state.items).toHaveLength(0);
    for (let t = 1; t <= FUSE_TICKS; t++) burn(state, t, () => 0);
    state.rows[0] = '...c.......';
    at(me, 2, 0);
    placeBomb(state, me);
    at(me, 0, 4);
    for (let t = 1; t <= FUSE_TICKS; t++) burn(state, t, () => 0);
    expect(state.items).toMatchObject([{ kind: 'heal', x: 3, y: 0 }]);
    at(me, 3, 0);
    me.hp = 50;
    pickUp(state, me);
    expect(me.hp).toBe(80);
  });

  it('closes rings from the outside in, knocking out who stands there', () => {
    const state = open();
    at(state.players[1], 1, 1);
    shrink(state, ringAt(state, 0));
    expect(state.rows[0]).toBe('xxxxxxxxxxx');
    expect(state.players[0]?.out).not.toBeNull();
    expect(state.players[1]?.out).toBeNull();
    expect(placesOf(state)).toEqual([2, 1]);
  });
});
