/**
 * Nỏ Thần's client. `createSoloApp` runs the rules and talks to the Hub, `FieldView` draws the field, `Builder`
 * holds the day's tools and `Pages` the drum and the turtle; this file keeps what lies over the field, takes the
 * pointer, tells what has happened, and sounds it.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { CitadelGame } from '../server/game/CitadelGame.js';
import {
  ARM_IDS,
  ARMS,
  type ArmId,
  BUILD_IDS,
  BUILDS,
  type BuildId,
  foeOf,
  type Harm,
  NODE_IDS,
  NODES,
  type NodeId,
  PERK_IDS,
  PERKS,
  PLACES,
} from '../server/game/content.js';
import { middleOf } from '../server/game/field.js';
import { type Event, FINE, H, type Input, type State, W } from '../server/game/model.js';
import { nightOf } from '../server/game/nights.js';
import { aimAt, plan } from '../server/game/player.js';
import {
  buildCost,
  canArm,
  canBuild,
  cityHp,
  clawsFor,
  countOf,
  foeHp,
  isLand,
  leftOf,
  mostOf,
  nodeCost,
  nodeOpen,
  perkCost,
  placeOf,
  raiseCost,
  razeWorth,
  stormSeconds,
} from '../server/game/power.js';
import { shareOf } from '../server/game/rules.js';
import { RAISE } from '../server/game/tuning.js';
import { Builder, cellUnder, standsAt, type Tool } from './builder.js';
import { nodeFace } from './drum.js';
import { amount, percent, span } from './format.js';
import { glyph } from './icons.js';
import { roomFor } from './layout.js';
import { el, Live, pic } from './live.js';
import { NewsDesk } from './news.js';
import { type Door, Pages } from './pages.js';
import { armPicture, buildPicture, foePicture, takeAll } from './pictures.js';
import { FieldView } from './scene.js';
import { sounds } from './sound.js';
import { stage } from './splash.js';
import { playOn, prepare } from './staging.js';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const labelsEl = byId('labels');
const veilEl = byId('veil');
const pickEl = byId('pick');
const billEl = byId('bill');
const params = new URLSearchParams(location.search);

/** The words over the field are written this often (s), and aims sent no oftener than this. */
const HUD_S = 0.1;
const AIM_S = 0.09;

const view = new FieldView(canvas);
const live = new Live();
const builder = new Builder();
const news = new NewsDesk(byId('banner'));
let sinceHud = 0;
let sinceAim = 0;
let sinceAuto = 0;
/** Money shown, which runs after what is there. */
let shown = 0;
/** Where the pointer is, on the field; null once the turtle aims. */
let pointer: { x: number; y: number } | null = null;
let sent = '';
/** Nights go on by themselves only while no page is open. */
let waiting = false;

const app = createSoloApp({
  game: new CitadelGame(),
  demoOptions: undefined,
  onRun(state) {
    if (params.has('demo')) prepare(state, params);
    builder.take(null);
    pointer = null;
    view.reset(state);
    open(null);
    news.clear();
    shown = state.cash;
    veilEl.hidden = true;
    if (state.away) welcome(state);
    live.run();
  },
  onEvent: happen,
  onFrame(state, dt, alpha) {
    if (!state) return;
    if (params.has('auto')) autoplay(state, dt);
    else aim(state, dt);
    builder.check(state);
    view.plan = state.phase === 'day' ? builder.plan(state) : null;
    view.draw(state, dt, alpha);
    news.tick(dt);
    shown += (state.cash - shown) * (1 - Math.exp(-dt * 9));
    if (Math.abs(state.cash - shown) < 1) shown = state.cash;
    sinceHud += dt;
    if (sinceHud < HUD_S) return;
    sinceHud = 0;
    live.run();
    pages.update();
  },
  onOver() {
    app.finish();
  },
  onPause() {},
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low' || params.has('low'));
  },
  onHidden(hidden) {
    sounds.setHidden(hidden);
    builder.cancel();
  },
  background: true,
});

const act = (input: Input) => {
  app.act(input);
};
/** Only read while a run is on. */
const now = () => app.runner.state as State;
const on =
  <T>(read: (state: State) => T, none: T) =>
  () => {
    const { state } = app.runner;
    return state ? read(state) : none;
  };

const pages = new Pages(
  byId('page'),
  now,
  act,
  () => open(null),
  () => sounds.play('page', { gain: 0.35, rate: 1.3 }),
);

function open(door: Door | null) {
  if (door === pages.door) return;
  pages.open(door);
  const { state } = app.runner;
  if (door) {
    builder.take(null);
    if (state?.onward) {
      waiting = true;
      act({ act: 'onward', on: false });
    }
  } else if (waiting) {
    waiting = false;
    act({ act: 'onward', on: true });
  }
  sounds.play('page', { rate: door ? 1 : 0.85, gain: 0.6 });
}

// ---- The weapon in hand

function aim(state: State, dt: number) {
  sinceAim += dt;
  if (state.phase !== 'night') {
    view.aim = null;
    return;
  }
  view.aim = pointer ?? state.aim;
  if (!pointer || sinceAim < AIM_S) return;
  const fine = (v: number, most: number) => Math.round(Math.max(0, Math.min(most, v)) * FINE);
  const [x, y] = [fine(pointer.x, W), fine(pointer.y, H)];
  if (`${x},${y}` === sent) {
    // The turtle takes over from a hand that rests.
    if (state.perks.nhac && state.idle > 90) pointer = null;
    return;
  }
  sinceAim = 0;
  sent = `${x},${y}`;
  act({ act: 'aim', x, y });
}

/** `?demo&auto`: the computer builds and shoots. */
function autoplay(state: State, dt: number) {
  view.aim = state.phase === 'night' ? state.aim : null;
  sinceAuto += dt;
  if (sinceAuto < 0.13) return;
  sinceAuto = 0;
  if (state.phase === 'night') for (const input of aimAt(state)) app.act(input);
  else app.act(plan(state));
}

// ---- The pointer

const fieldAt = (e: PointerEvent, high = 0) => view.under(e.clientX, e.clientY, high);

canvas.addEventListener('pointerdown', (e) => {
  const { state } = app.runner;
  if (!state) return;
  if (e.button === 2) {
    builder.take(null);
    return;
  }
  if (state.phase === 'night') {
    pointer = fieldAt(e, 0.4);
    sinceAim = AIM_S;
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  builder.press(state, cellUnder(fieldAt(e)));
  if (builder.picked !== null) sounds.play('page', { gain: 0.4, rate: 1.2 });
  tellBill(e);
});
canvas.addEventListener('pointermove', (e) => {
  const { state } = app.runner;
  if (!state) return;
  if (state.phase === 'night') {
    pointer = fieldAt(e, 0.4);
    return;
  }
  if (e.pointerType === 'touch' && !builder.busy) return;
  builder.over(cellUnder(fieldAt(e)));
  tellBill(e);
});
canvas.addEventListener('pointerup', (e) => {
  const { state } = app.runner;
  if (state?.phase !== 'day') return;
  const { tool } = builder;
  const cells = builder.release(state, e.pointerType === 'touch');
  if (cells.length && tool === 'raze') for (const at of cells) act({ act: 'raze', at });
  else if (cells.length && tool) act({ act: 'build', id: tool as BuildId, at: cells });
  if (e.pointerType === 'touch') billEl.hidden = true;
});
canvas.addEventListener('pointercancel', () => builder.cancel());
canvas.addEventListener('pointerleave', () => {
  if (!builder.busy) builder.cancel();
  billEl.hidden = true;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

/** What the cells under the hand come to, beside the pointer. */
function tellBill(e: PointerEvent) {
  const { state } = app.runner;
  const { tool } = builder;
  if (!state || !tool || state.phase !== 'day') {
    billEl.hidden = true;
    return;
  }
  const { cells, paid, sum } = builder.bill(state);
  billEl.hidden = !cells.length;
  if (!cells.length) return;
  const none = tool !== 'raze' && !leftOf(state, tool);
  billEl.classList.toggle('short', paid < cells.length);
  billEl.classList.toggle('raze', tool === 'raze');
  billEl.textContent = none
    ? 'Hết lượt đặt'
    : `${cells.length > 1 ? `${paid}× ` : ''}${tool === 'raze' ? '+' : ''}${amount(sum)}`;
  const lift = e.pointerType === 'touch' ? 74 : 26;
  billEl.style.transform = `translate(${Math.min(innerWidth - 90, e.clientX + 14)}px, ${Math.max(8, e.clientY - lift)}px)`;
}

// ---- What lies over the field

const HARMS: Record<Harm, string> = { ten: 'tên', da: 'đá', lua: 'lửa', set: 'sét' };
/** What a foe fears and shrugs off. */
function fears(kind: number): string {
  const takes = Object.entries(foeOf(kind).takes ?? {}) as [Harm, number][];
  const list = (test: (share: number) => boolean) =>
    takes
      .filter(([, share]) => test(share))
      .map(([harm]) => HARMS[harm])
      .join(', ');
  const [weak, hard] = [list((x) => x > 1), list((x) => x < 1)];
  return [weak && `Sợ ${weak}`, hard && `Lì ${hard}`].filter(Boolean).join(' · ');
}

const affordable = (state: State): boolean =>
  NODE_IDS.some(
    (id) =>
      state.ups[id] < NODES[id].max && nodeOpen(state, id) && state.cash >= nodeCost(state, id),
  );
const gifts = (state: State): boolean =>
  PERK_IDS.some((id) => state.perks[id] < PERKS[id].max && state.claws >= perkCost(state, id));

function dress() {
  live.watch(
    on((s) => s.phase, 'day'),
    (phase) => {
      document.body.dataset.phase = phase;
      billEl.hidden = true;
    },
  );
  live.watch(
    () => builder.tool ?? '',
    (tool) => {
      canvas.dataset.tool = tool;
    },
  );

  const cash = el('b', {});
  live.text(
    cash,
    on(() => amount(shown), ''),
  );
  const claws = el('span', { class: 'mong' });
  live.text(
    claws,
    on((s) => amount(s.claws), ''),
  );
  live.flag(
    claws,
    'away',
    on((s) => !s.clawed, true),
  );
  byId('purse').append(el('i', { class: 'coin' }), cash, claws);

  const night = el('b', {});
  live.text(
    night,
    on((s) => `Đêm ${s.night}`, ''),
  );
  const where = el('span', {});
  live.text(
    where,
    on((s) => placeOf(s.night).name, ''),
  );
  byId('when').append(night, where);

  live.part(
    byId('fore'),
    on((s) => `${s.night}`, ''),
    () => {
      const { state } = app.runner;
      if (!state) return [];
      return nightOf(state.night).groups.map(({ kind, count }) =>
        el(
          'button',
          {
            class: foeOf(kind).boss ? 'foe boss' : 'foe',
            label: `${foeOf(kind).name} ${count}`,
            onclick: () => tellFoe(kind),
          },
          pic(foePicture(kind)),
          el('b', {}, foeOf(kind).boss ? 'Trùm' : String(count)),
        ),
      );
    },
  );

  siege();
  doors();
  works();
  arms();

  const go = byId<HTMLButtonElement>('go');
  go.append(glyph('dem'), el('b', {}, 'Vào đêm'));
  go.addEventListener('click', () => act({ act: 'night' }));
}

/** By night: the city's strength, how much of the horde is left, and the boss. */
function siege() {
  const [hp, horde, boss] = [el('i', {}), el('i', {}), el('i', {})];
  live.fill(
    hp,
    on((s) => s.hp / cityHp(s), 1),
  );
  live.fill(horde, on(shareOf, 0));
  const bossOf = (s: State) => s.foes.find((foe) => foeOf(foe.k).boss);
  live.fill(
    boss,
    on((s) => {
      const foe = bossOf(s);
      return foe ? foe.hp / foeHp(foe.k, s.night) : 0;
    }, 0),
  );
  const strength = el('span', {});
  live.text(
    strength,
    on((s) => amount(Math.max(0, s.hp)), ''),
  );
  const left = el('span', {});
  live.text(
    left,
    on((s) => `Còn ${nightOf(s.night).arrivals.length - s.slain}`, ''),
  );
  const name = el('span', {});
  live.text(
    name,
    on((s) => {
      const foe = bossOf(s);
      return foe ? foeOf(foe.k).name : '';
    }, ''),
  );
  const wall = el('div', { class: 'bar wall' }, hp, strength);
  live.flag(
    wall,
    'low',
    on((s) => s.hp < cityHp(s) * 0.35, false),
  );
  const bossBar = el('div', { class: 'bar boss' }, boss, name);
  live.flag(
    bossBar,
    'away',
    on((s) => !bossOf(s), true),
  );
  byId('siege').append(wall, el('div', { class: 'bar horde' }, horde, left), bossBar);
}

function doors() {
  const door = (
    id: Door,
    name: string,
    icon: HTMLElement,
    hidden: (s: State) => boolean,
    fresh: (s: State) => boolean,
  ) => {
    const node = el(
      'button',
      { class: `door to-${id}`, label: name, onclick: () => open(id) },
      icon,
      el('span', {}, name),
    );
    live.flag(node, 'away', on(hidden, true));
    live.flag(node, 'fresh', on(fresh, false));
    return node;
  };
  byId('doors').append(
    door('drum', 'Nâng cấp', glyph('trong'), () => false, affordable),
    door(
      'shell',
      'Rùa vàng',
      glyph('mai'),
      (s) => !s.clawed && !clawsFor(s.held),
      (s) => gifts(s) || (clawsFor(s.held) >= Math.max(3, s.clawed) && s.part > 0),
    ),
  );
}

/** The day's palette. */
function works() {
  live.part(
    byId('works'),
    on((s) => BUILD_IDS.filter((id) => canBuild(s, id)).join(), ''),
    (inner) => {
      const { state } = app.runner;
      if (!state) return [];
      const card = (tool: Exclude<Tool, null>, face: Node, name: string) => {
        const node = el(
          'button',
          {
            class: `work to-${tool}`,
            label: name,
            onclick: () => {
              builder.take(tool);
              sounds.play('page', { gain: 0.4, rate: 1.2 });
              live.run();
            },
          },
          face,
          el('span', {}, name),
        );
        inner.flag(node, 'on', () => builder.tool === tool);
        if (tool === 'raze') return node;
        const price = el('b', {});
        inner.text(price, () => (leftOf(now(), tool) ? amount(buildCost(now(), tool)) : 'Hết'));
        inner.flag(node, 'off', () => !leftOf(now(), tool) || now().cash < buildCost(now(), tool));
        const count = el('em', {});
        inner.text(count, () => `${countOf(now(), tool)}/${mostOf(now(), tool)}`);
        node.append(price, count);
        return node;
      };
      const known = BUILD_IDS.filter((id) => canBuild(state, id));
      if (!known.length) return [];
      return [
        ...known.map((id) => card(id, pic(buildPicture(id)), BUILDS[id].name)),
        card('raze', glyph('xeng'), 'Gỡ bỏ'),
      ];
    },
  );
  live.part(
    pickEl,
    on((s) => {
      const at = builder.picked;
      if (at === null || s.phase !== 'day') return '';
      const it = standsAt(s, at);
      return it ? `${at}|${it.kind}|${'lv' in it ? it.lv : 0}|${s.cash >= costUp(s, at)}` : '';
    }, ''),
    () => {
      const { state } = app.runner;
      const at = builder.picked;
      const it = state && at !== null ? standsAt(state, at) : undefined;
      pickEl.hidden = !it;
      if (!state || !it || at === null) return [];
      const { x, y } = middleOf(at);
      const spot = view.at(x, y);
      const wide = 230;
      pickEl.style.left = `${Math.max(wide / 2 + 8, Math.min(innerWidth - wide / 2 - 8, spot.x))}px`;
      pickEl.style.top = `${Math.max(150, Math.min(innerHeight - 190, spot.y - 34))}px`;
      const tower = 'lv' in it ? it : null;
      const worth = razeWorth(state, it.kind, tower?.lv);
      const up = tower && tower.lv < RAISE.most ? raiseCost(state, tower.kind, tower.lv) : 0;
      return [
        el(
          'header',
          {},
          el('b', {}, BUILDS[it.kind].name),
          tower && el('span', {}, `Cấp ${tower.lv}`),
        ),
        el('p', {}, BUILDS[it.kind].says),
        up
          ? el(
              'button',
              {
                class: `buy dong${state.cash < up ? ' off' : ''}`,
                onclick: () => act({ act: 'raise', at }),
              },
              el('span', {}, `Lên cấp ${(tower?.lv ?? 0) + 1}`),
              el('b', {}, amount(up)),
            )
          : null,
        el(
          'button',
          { class: 'buy back', onclick: () => act({ act: 'raze', at }) },
          el('span', {}, 'Gỡ, lấy lại'),
          el('b', {}, amount(worth)),
        ),
      ];
    },
  );
}
function costUp(state: State, at: number): number {
  const tower = state.towers.find((it) => it.at === at);
  return tower ? raiseCost(state, tower.kind, tower.lv) : 0;
}

/** By night: the weapons, the storm, and how the night goes. */
function arms() {
  live.part(
    byId('arms'),
    on((s) => ARM_IDS.filter((id) => canArm(s, id)).join(), ''),
    (inner) => {
      const { state } = app.runner;
      if (!state) return [];
      const known = ARM_IDS.filter((id) => canArm(state, id));
      if (known.length < 2) return [];
      return known.map((id) => {
        const node = el(
          'button',
          { class: `arm ${id}`, label: ARMS[id].name },
          pic(armPicture(id)),
          el('span', {}, ARMS[id].name),
          el('kbd', {}, String(ARM_IDS.indexOf(id) + 1)),
        );
        node.addEventListener('pointerdown', () => takeArm(id));
        inner.flag(node, 'on', () => now().arm === id);
        return node;
      });
    },
  );
  const storm = byId<HTMLButtonElement>('storm');
  storm.append(glyph('than'), el('span', {}, 'Vạn Tiễn'));
  storm.addEventListener('pointerdown', () => act({ act: 'storm' }));
  live.watch(
    on((s) => Math.round((s.storm > 0 ? s.storm / (stormSeconds(s) * 30) : s.charge) * 100), 0),
    (charge) => storm.style.setProperty('--charge', String(Math.min(100, charge))),
  );
  live.flag(
    storm,
    'ready',
    on((s) => s.charge >= 1 && s.storm <= 0, false),
  );
  live.flag(
    storm,
    'on',
    on((s) => s.storm > 0, false),
  );
  live.flag(
    storm,
    'away',
    on((s) => !s.ups.than, true),
  );

  const toggle = (
    name: 'fast' | 'onward',
    icon: HTMLElement,
    label: string,
    perk: 'mat' | 'nhac',
  ) => {
    const node = el(
      'button',
      { class: `toggle ${name}`, label, onclick: () => act({ act: name, on: !now()[name] }) },
      icon,
      el('span', {}, label),
    );
    live.flag(
      node,
      'on',
      on((s) => s[name], false),
    );
    live.flag(
      node,
      'away',
      on((s) => !s.perks[perk], true),
    );
    return node;
  };
  byId('toggles').append(
    toggle('fast', glyph('nhanh2'), 'Nhanh', 'mat'),
    toggle('onward', glyph('vong'), 'Tự vào đêm', 'nhac'),
  );
}

function takeArm(id: ArmId) {
  if (!canArm(now(), id) || now().arm === id) return;
  act({ act: 'arm', id });
  sounds.play('hammer', { gain: 0.6, rate: 1.2 });
}

// ---- What has happened

/** Words that rise from a place of the field. */
function rise(text: string, x: number, y: number, look: string) {
  if (document.hidden || labelsEl.childElementCount > 16) return;
  const at = view.at(x, y, 0.8);
  const node = el('span', { class: look }, text);
  node.style.left = `${Math.max(30, Math.min(innerWidth - 40, at.x))}px`;
  node.style.top = `${Math.max(70, at.y)}px`;
  labelsEl.append(node);
  node.addEventListener('animationend', () => node.remove());
}

function tellFoe(kind: number, more = '') {
  const { name, says, boss } = foeOf(kind);
  news.tell({
    face: pic(foePicture(kind)),
    ...{ title: name, text: says, more: more || fears(kind), seconds: boss ? 6 : 4.5 },
    look: boss ? 'boss' : 'foe',
  });
}

const wobble = (by = 0.12) => 1 + (Math.random() - 0.5) * by * 2;
const panOf = (x: number, y: number) => (view.at(x, y).x / innerWidth - 0.5) * 1.1;
let spat = 0;

/** What a shot sounds like, for the player's own weapon. */
function soundShot(arm: ArmId) {
  if (arm === 'no') sounds.play('loose', { rate: 1.45 * wobble(), gain: 0.34, pan: -0.25 });
  else if (arm === 'da') sounds.play('thwack', { rate: 0.62 * wobble(), gain: 0.9, pan: -0.25 });
  else if (arm === 'lua' && spat++ % 3 === 0)
    sounds.play('flame', { rate: 0.85 * wobble(), gain: 0.4, pan: -0.2 });
}

function soundTower(state: State, at: number) {
  const { x, y } = middleOf(at);
  const pan = panOf(x, y);
  switch (state.towers.find((tower) => tower.at === at)?.kind) {
    case 'choi':
      sounds.play('loose', { rate: 1.8 * wobble(), gain: 0.1, pan });
      break;
    case 'coi':
      sounds.play('thwack', { rate: 0.85 * wobble(), gain: 0.28, pan });
      break;
    case 'be':
      sounds.play('flame', { rate: 1.2 * wobble(), gain: 0.14, pan });
      break;
    case 'chieng':
      sounds.play('gong', { rate: wobble(0.04), gain: 0.6, pan });
      break;
    case 'voi':
      sounds.play('herd', { gain: 0.5, pan });
      break;
  }
}

function happen(event: Event) {
  const state = app.runner.state;
  if (!state) return;
  view.happen(event, state);
  switch (event.kind) {
    case 'dusk':
      sounds.play('drum');
      builder.take(null);
      open(null);
      waiting = false;
      sent = '';
      news.clear();
      break;
    case 'come': {
      const foe = state.foes.find((it) => it.id === event.id);
      if (!foe) break;
      if (foeOf(foe.k).boss) {
        sounds.play('roar');
        tellFoe(foe.k);
      } else if (event.first) tellFoe(foe.k);
      break;
    }
    case 'shot':
      soundShot(event.arm);
      break;
    case 'tower':
      soundTower(state, event.at);
      break;
    case 'hit':
      if (event.hard) {
        sounds.play('crit', { gain: 0.22, rate: 1.3 * wobble(), pan: panOf(event.x, event.y) });
        rise(amount(event.dmg), event.x, event.y, 'hard');
      }
      break;
    case 'boom':
      sounds.play('rock', { gain: 0.6, rate: 1.1 * wobble(), pan: panOf(event.x, event.y) });
      break;
    case 'bolt':
      sounds.play('spark', { gain: 0.42, rate: 1.2 * wobble() });
      break;
    case 'slain': {
      const { boss } = foeOf(event.k);
      sounds.play('squish', {
        gain: boss ? 0.8 : 0.22,
        rate: (boss ? 0.6 : 1.1) * wobble(0.2),
        pan: panOf(event.x, event.y),
      });
      if (event.lucky || boss) {
        rise(`+${amount(event.cash)}`, event.x, event.y, 'cash');
        sounds.play('coin', { gain: 0.5 });
      }
      if (boss) sounds.play('gift', { gain: 0.8 });
      break;
    }
    case 'bite':
      sounds.play('gnaw', { gain: 0.5, rate: 0.8 * wobble() });
      byId('siege').classList.remove('hurt');
      void byId('siege').offsetWidth;
      byId('siege').classList.add('hurt');
      break;
    case 'hack':
      sounds.play('gnaw', { gain: 0.2, rate: wobble(0.2) });
      break;
    case 'broken':
      sounds.play('broken', { gain: 0.7 });
      break;
    case 'ablaze':
      sounds.play('flame', { gain: 0.6, rate: 0.75 });
      break;
    case 'trick':
      if (event.what === 'heal') sounds.play('heal', { gain: 0.35 });
      else if (event.what === 'dash') sounds.play('roar', { gain: 0.35, rate: 1.3 });
      else sounds.play('omen', { gain: 0.6 });
      break;
    case 'ready':
      sounds.play('ready', { gain: 0.6 });
      break;
    case 'storm':
      sounds.play('storm');
      sounds.play('drum', { gain: 0.6, rate: 1.2 });
      break;
    case 'dawn':
      sounds.play('dawn', { gain: 0.8 });
      news.clear();
      news.tell({
        ...{
          title: `Giữ được đêm ${event.night}!`,
          text: `Nhặt ${amount(event.cash)} · thưởng ${amount(event.bonus)}`,
        },
        ...{ more: event.record && event.night > 1 ? 'Kỷ lục mới' : '', look: 'dawn', seconds: 4 },
      });
      if (event.night === 12 && !state.clawed)
        news.tell({
          face: glyph('mai'),
          ...{
            title: 'Rùa vàng nổi lên',
            text: 'Xây lại thành để nhận móng rùa',
            look: 'dawn',
            seconds: 6,
          },
        });
      break;
    case 'fallen':
      sounds.play('fallen');
      news.clear();
      news.tell({
        ...{
          title: 'Thành vỡ!',
          text: `Diệt được ${percent(event.share).replace(/,\d/, '')} quái đêm ${event.night}`,
        },
        ...{ more: `Giữ lại ${amount(event.cash)} đồng`, look: 'fallen', seconds: 4.5 },
      });
      break;
    case 'moved': {
      builder.take(null);
      const place = PLACES[event.place];
      sounds.play('gift');
      if (place)
        news.tell({
          ...{ title: place.name, text: place.says, look: 'move', seconds: 6 },
          more: event.cash ? `Dỡ trại cũ, lấy lại đủ ${amount(event.cash)} đồng` : '',
        });
      break;
    }
    case 'bought': {
      sounds.play('buy', { rate: 1 + Math.min(0.5, event.level * 0.02) });
      if (event.level === 1 && !NODES[event.id].by) unlocked(event.id);
      break;
    }
    case 'built':
      if (isLand(event.id) && event.id !== 'chong') sounds.play('dig', { gain: 0.8 });
      else sounds.play('hammer', { gain: 0.8 });
      break;
    case 'razed': {
      const { x, y } = middleOf(event.at);
      sounds.play('dig', { gain: 0.7, rate: 0.85 });
      rise(`+${amount(event.cash)}`, x, y, 'cash');
      break;
    }
    case 'raised':
      sounds.play('hammer');
      sounds.play('ready', { gain: 0.4, rate: 1.2 });
      break;
    case 'reborn':
      view.reset(state);
      shown = state.cash;
      sounds.play('gift');
      break;
    case 'perk':
      sounds.play('gift', { gain: 0.6, rate: 1.15 });
      break;
    case 'no':
      sounds.play('no', { gain: 0.6 });
      byId('purse').classList.remove('no');
      void byId('purse').offsetWidth;
      byId('purse').classList.add('no');
      break;
  }
}

/** A new thing to build is taken in hand at once; a new weapon is told of. */
function unlocked(id: NodeId) {
  const build = BUILD_IDS.find((it) => BUILDS[it].needs === id);
  const arm = ARM_IDS.find((it) => it === id);
  if (!build && !arm) return;
  news.tell({
    face: nodeFace(id),
    ...{
      title: build ? BUILDS[build].name : arm ? ARMS[arm].name : '',
      look: 'open',
      seconds: 4.5,
    },
    text: build ? BUILDS[build].says : arm ? ARMS[arm].says : '',
  });
}

function welcome({ away }: State) {
  if (!away) return;
  const shut = () => {
    veilEl.hidden = true;
    act({ act: 'back' });
    sounds.play('coin');
  };
  veilEl.replaceChildren(
    el(
      'div',
      { class: 'card' },
      el('h2', {}, 'Thành vẫn vững'),
      el('p', {}, `Bạn đi ${span(away.seconds)}, dân trong thành đúc thêm đồng`),
      el('b', { class: 'sum dong' }, `+${amount(away.cash)}`),
      el('button', { class: 'buy dong', onclick: shut }, el('span', {}, 'Lên mặt thành')),
    ),
  );
  veilEl.hidden = false;
}

window.addEventListener('keydown', (e) => {
  const { state } = app.runner;
  if (!state || e.repeat) return;
  const digit = Number(e.key);
  if (e.key === 'Escape') {
    if (pages.door) open(null);
    else builder.take(null);
  } else if (e.key === 'e' || e.key === 'Tab') {
    e.preventDefault();
    if (state.phase === 'day') open(pages.door ? null : 'drum');
  } else if (state.phase === 'night') {
    const arm = ARM_IDS[digit - 1];
    if (arm) takeArm(arm);
    else if (e.key === ' ') {
      e.preventDefault();
      act({ act: 'storm' });
    }
  } else if (!pages.door && digit) {
    const id = BUILD_IDS.filter((it) => canBuild(state, it))[digit - 1];
    if (id) builder.take(id);
  }
});

/** Plays on this many seconds at once; `auto` lets the computer play them. */
function skip(seconds: number, auto = true) {
  const { state } = app.runner;
  if (!state || !params.has('demo')) return;
  playOn(state, seconds, auto);
  view.reset(state);
}

dress();
const resize = () => {
  view.resize(innerWidth, innerHeight, roomFor(innerWidth, innerHeight));
  pages.fit();
  builder.picked = null;
};
window.addEventListener('resize', resize);
resize();
if (params.has('splash')) void document.fonts.ready.then(() => stage(view));
else
  void Promise.all([
    document.fonts.load('400 20px "Protest Strike"', 'Nỏ 12'),
    document.fonts.load('500 14px "Afacad"', 'Nỏ 12'),
    document.fonts.load('700 14px "Afacad"', 'Nỏ 12'),
  ]).finally(() => {
    app.start();
    if (!params.has('still')) takeAll(() => {});
  });

declare global {
  interface Window {
    noThan: {
      /** Where a place of the field is in the window, for browser tests and pictures. */
      at(x: number, y: number): { x: number; y: number };
      skip(seconds: number, auto?: boolean): void;
      act(input: Input): void;
      open(door: Door | null): void;
      pick(id: NodeId): void;
      take(tool: Tool): void;
      state(): State | null;
      view: FieldView;
    };
  }
}
window.noThan = {
  at: (x, y) => view.at(x, y),
  skip,
  act,
  open,
  pick: (id) => pages.pick(id),
  take: (tool) => builder.take(tool),
  state: () => app.runner.state,
  view,
};

const byTouch = matchMedia('(pointer: coarse)').matches;
const guarding = () => !!app.runner.state && veilEl.hidden;
createGuide({
  id: 'no-than',
  known: () => (app.runner.state?.best ?? 0) > 1,
  hold: app.wait,
  steps: [
    {
      text: 'Bấm để vào đêm đầu tiên.',
      at: '#go',
      when: () => guarding() && now().phase === 'day' && !pages.door,
      done: () => app.runner.state?.phase === 'night',
    },
    {
      text: byTouch
        ? 'Chạm vào quái để ngắm. Nỏ tự bắn liên tục.'
        : 'Đưa chuột vào quái để ngắm. Nỏ tự bắn liên tục.',
      at: () => {
        const foe = now().foes[0];
        return foe ? boxAround(view.at(foe.x, foe.y), 70) : null;
      },
      open: true,
      when: () => guarding() && now().phase === 'night',
      done: () => !!app.runner.state && now().slain > 3,
    },
    {
      text: 'Nhặt được đồng thì vào đây nâng cấp.',
      at: '.door.to-drum',
      when: () => guarding() && now().phase === 'day' && affordable(now()),
      done: () => pages.door === 'drum',
    },
    {
      text: 'Bấm Đúc để nâng cấp món đang chọn.',
      at: '.drums .buy:not([aria-disabled="true"])',
      when: () => guarding() && pages.door === 'drum',
      change: () => (app.runner.state ? Object.values(now().ups).join() : ''),
    },
    {
      text: 'Ban ngày, chọn một món rồi kéo trên bãi để đắp. Chừa một lối để dồn quái.',
      at: '#works',
      when: () =>
        guarding() && now().phase === 'day' && !pages.door && !!byId('works').childElementCount,
    },
  ],
});
