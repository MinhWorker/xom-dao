/** A fight, worked out whole as the weapon is handed over: the same weapon always ends the same way. */
import { BEASTS, type Beast, HEROES, KIND, levelAt, type Row } from './content.js';
import type { Blow, Fault, Fight, Kind, Stats } from './model.js';

/** A fight longer than this (s) is lost: the hero is worn out. */
const LONGEST = 30;
/** Blows a point of toughness is good for. */
const BLOWS_PER_TOUGH = 1.1;
/** What a broken weapon still does. */
const BROKEN = 0.3;

const round = (n: number) => Math.round(n * 100) / 100;

/** Seconds between two blows of a weapon. */
export const paceOf = (weight: number): number => 0.62 + weight * 0.022;

/** The share of blows a beast slips away from. */
export const missOf = (beast: Beast, weight: number): number =>
  Math.min(0.65, Math.max(0, beast.quick * (weight - 3) * 0.022));

export interface Bite {
  /** What the blade does past the hide, and what the element adds. */
  blade: number;
  element: number;
  /** What the hide takes off. */
  lost: number;
}

export function biteOf(beast: Beast, stats: Stats): Bite {
  const hide = Math.max(0, beast.hide - stats.weight);
  let blade = Math.max(stats.sharp * 0.15, stats.sharp - hide);
  if (beast.ghost && !stats.holy) blade *= 0.2;
  const { element, power } = stats;
  const share =
    element === null ? 0 : element === beast.weak ? 1.8 : element === beast.resists ? 0.2 : 0.65;
  return { blade, element: power * share, lost: stats.sharp - blade };
}

export const heroHealth = (level: number): number => {
  const row = levelAt(level);
  return Math.round((60 + level * 8) * HEROES[row.hero].health);
};

export function fight(level: number, kind: Kind, stats: Stats, row: Row = levelAt(level)): Fight {
  const beast: Beast = BEASTS[row.beast];
  const health = heroHealth(level);
  const { blade, element } = biteOf(beast, stats);
  const pace = paceOf(stats.weight);
  const miss = missOf(beast, stats.weight);
  const bite = 1.5 / (1 + beast.quick * 0.25);
  const wear = (1 + beast.hide * 0.06) * (beast.acid ? 1.6 : 1);
  const blows: Blow[] = [];
  let hero = health;
  let foe = row.health;
  let edge = stats.tough * BLOWS_PER_TOUGH;
  let snapped = false;
  let slip = miss > 0 ? 0.5 : 0;
  let misses = 0;
  let mine = KIND[kind].first ? 0.4 : 0.9;
  let theirs = KIND[kind].first ? 1.9 : 1.2;
  let at = 0;
  while (hero > 0 && foe > 0) {
    at = Math.min(mine, theirs);
    if (at > LONGEST) break;
    if (mine <= theirs) {
      mine += pace;
      slip += miss;
      if (slip >= 1) {
        slip -= 1;
        misses++;
        blows.push({ at: round(at), by: 'hero', kind: 'miss', hurt: 0, left: Math.ceil(foe) });
        continue;
      }
      const hurt = (blade + element) * (snapped ? BROKEN : 1);
      foe = Math.max(0, foe - hurt);
      let what: Blow['kind'] = !snapped && hurt < stats.sharp * 0.55 ? 'soak' : 'hit';
      if (!snapped) {
        edge -= wear;
        if (edge <= 0 && foe > 0) {
          snapped = true;
          what = 'snap';
        }
      }
      blows.push({
        at: round(at),
        by: 'hero',
        kind: what,
        hurt: Math.round(hurt),
        left: Math.ceil(foe),
      });
    } else {
      theirs += bite;
      hero = Math.max(0, hero - row.hit);
      blows.push({
        at: round(at),
        by: 'beast',
        kind: 'hit',
        hurt: Math.round(row.hit),
        left: Math.ceil(hero),
      });
    }
  }
  const won = foe <= 0;
  let fault: Fault | null = null;
  if (!won) {
    if (beast.ghost && !stats.holy) fault = 'ghost';
    else if (snapped) fault = 'snap';
    else if (misses * 4 > blows.filter((b) => b.by === 'hero').length) fault = 'miss';
    else if (blade < stats.sharp * 0.6) fault = 'soak';
    else fault = 'blunt';
  }
  return {
    won,
    blows,
    hero: health,
    beast: row.health,
    fault,
    seconds: round(Math.min(at, LONGEST)),
  };
}
