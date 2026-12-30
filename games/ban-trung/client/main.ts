/**
 * Bắn Trứng's client. `createSoloApp` runs the rules and talks to the Hub; this file takes aim and
 * writes the notes. A mouse aims by moving and fires on a click; a finger aims while it is down and
 * fires when it lifts, or calls the shot off over the gun, where a tap swaps the two eggs.
 */
import { boxAround, createGuide } from '@xomdao/bridge';
import { createSoloApp } from '@xomdao/solo/client';
import { EggGame } from '../server/game/EggGame.js';
import {
  type Event,
  GUN,
  KINDS,
  LINE_Y,
  MAX_AIM,
  ROW_H,
  type State,
  TICK_RATE,
  WIDTH,
} from '../server/game/model.js';
import { choose } from '../server/game/player.js';
import { canFire, comboOf, goalOf, xOf, yOf } from '../server/game/rules.js';
import { CUP, GUN_ZONE, toBox, toScreen } from './layout.js';
import { EggView } from './scene.js';
import { sounds } from './sound.js';

const NAMES: Record<(typeof KINDS)[number], string> = {
  'dua-hau': 'Dưa hấu',
  'trung-ga': 'Trứng gà',
  'thanh-long': 'Thanh long',
  'trung-vit': 'Trứng vịt',
  dua: 'Dứa',
  'mang-cut': 'Măng cụt',
  'trung-cut': 'Trứng cút',
  cam: 'Cam',
};
/** How long the end is left on screen before the Hub's results. */
const OUTRO_MS = 2600;
/** A shot asked for this long before the gun is ready still goes (ms). */
const EARLY_MS = 350;
/** Aiming with the arrow keys, hundredths of a degree a second. */
const KEY_SPEED = 7000;
/** Between two heartbeats while the eggs are near the line (ms). */
const BEAT_MS = 720;
const SHORT_GUIDE = 2.6;

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const scoreEl = byId('score');
const bestEl = byId('best');
const comboEl = byId('combo');
const levelEl = byId('level');
const goalEl = byId('goal');
const heldEl = byId('held');
const bannerEl = byId('banner');
const hintEl = byId('hint');
const labelsEl = byId('labels');
const sheetEl = byId('sheet');
const pauseBtn = byId('pause');

const params = new URLSearchParams(location.search);
let aim = 0;
let guide = true;
let aiming = false;
let early = 0;
let fired = false;
let shownScore = 0;
let beatAt = 0;
let turning = 0;
let popAt = 0;
let popStep = 0;
let pictures: string[] = [];

const view = new EggView(
  canvas,
  byId<HTMLCanvasElement>('box'),
  byId<HTMLCanvasElement>('lip'),
  (kind, x) => {
    const now = performance.now();
    popStep = now - popAt < 260 ? Math.min(12, popStep + 1) : 0;
    popAt = now;
    const wet = !(KINDS[kind] ?? '').startsWith('trung');
    sounds.play(wet ? 'squish' : 'crack', {
      pan: view.panOf(x),
      rate: 1 + popStep * 0.06,
      gain: 0.8,
    });
  },
);

const app = createSoloApp({
  game: new EggGame(),
  demoOptions: undefined,
  onRun(state, fresh) {
    view.reset();
    labelsEl.replaceChildren();
    bannerEl.className = 'banner';
    shownScore = state.score;
    fired = !fresh;
    early = 0;
    hintEl.textContent = matchMedia('(pointer: coarse)').matches
      ? 'Kéo để ngắm, thả tay để bắn'
      : 'Bấm chuột để bắn, chuột phải để đổi trứng';
    drawNotes(state, true);
  },
  onEvent: happen,
  onFrame: frame,
  onOver(state, replayed) {
    drawNotes(state, true);
    hintEl.hidden = true;
    say(state.over ? 'Trứng chạm vạch!' : 'Hết lượt', { stay: true, end: true });
    if (replayed) {
      app.finish();
      return;
    }
    view.collapse(state);
    sounds.play('over');
    window.setTimeout(() => app.finish(), OUTRO_MS);
  },
  onPause(paused) {
    sheetEl.hidden = !paused;
    pauseBtn.hidden = paused;
    aiming = false;
    if (paused) byId('resume').focus({ preventScroll: true });
  },
  onSettings(settings) {
    sounds.apply(settings);
    view.setGraphics(settings.graphics === 'low');
    guide = settings.preferences?.guide !== false;
  },
  onHidden: (hidden) => sounds.setHidden(hidden),
});

/** Shows, writes and sounds what has just happened. */
function happen(event: Event) {
  const { state } = app.runner;
  if (!state) return;
  view.happen(event, state);
  switch (event.kind) {
    case 'fire':
      fired = true;
      sounds.play('fire', { rate: 0.95 + Math.random() * 0.1 });
      break;
    case 'swap':
      sounds.play('swap');
      break;
    case 'bounce':
      sounds.play('bounce', { pan: view.panOf(event.x) });
      break;
    case 'land':
      sounds.play('land', { pan: view.panOf(event.x), rate: 0.94 + Math.random() * 0.12 });
      break;
    case 'blast':
      sounds.play('blast', { pan: view.panOf(xOf(event.at.row, event.at.col)) });
      break;
    case 'hold':
      sounds.play('hold');
      break;
    case 'pop':
    case 'fall': {
      const first = event.eggs[0];
      if (!first) break;
      const fall = event.kind === 'fall';
      label(`+${number(event.points)}`, middle(event.eggs, state), event.eggs.length, fall);
      if (fall)
        sounds.play('fall', { delay: 120, gain: Math.min(1, 0.5 + event.eggs.length / 12) });
      break;
    }
    case 'clear':
      say(`Sạch thùng! +${number(event.points)}`);
      sounds.play('level');
      break;
    case 'level': {
      const kind = event.newKind === null ? undefined : KINDS[event.newKind];
      say(kind ? `Thêm ${NAMES[kind].toLowerCase()}!` : `Cấp ${event.level}`, {
        picture: event.newKind,
      });
      sounds.play('level');
      break;
    }
  }
}

function middle(eggs: { row: number; col: number }[], state: State) {
  const x = eggs.reduce((n, e) => n + xOf(e.row, e.col), 0) / eggs.length;
  const y = eggs.reduce((n, e) => n + yOf(state, e.row), 0) / eggs.length;
  return toScreen(view.layout, x, Math.max(0.9, y));
}

function label(text: string, at: { x: number; y: number }, size: number, fall: boolean) {
  const el = document.createElement('span');
  el.className = `label${fall ? ' fall' : ''}`;
  el.textContent = text;
  el.style.setProperty('--big', String(Math.min(22, size * 1.6)));
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y + (fall ? 26 : 0)}px`;
  if (fall) el.style.animationDelay = '140ms';
  el.addEventListener('animationend', () => el.remove());
  labelsEl.append(el);
}

function say(text: string, { stay = false, end = false, picture = null as number | null } = {}) {
  bannerEl.replaceChildren();
  if (picture !== null) {
    const img = new Image();
    img.src = pictures[picture] ?? '';
    img.alt = '';
    bannerEl.append(img);
  }
  bannerEl.append(text);
  bannerEl.className = 'banner';
  void bannerEl.offsetWidth;
  bannerEl.className = `banner ${stay ? 'stay' : 'shown'}${end ? ' end' : ''}`;
}

function bump(el: HTMLElement) {
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

const number = (n: number) => n.toLocaleString('vi-VN');
let notesKey = '';
function drawNotes(state: State, now = false) {
  const gap = state.score - shownScore;
  shownScore = now || gap < 3 ? state.score : shownScore + Math.ceil(gap * 0.18);
  const combo = comboOf(state.streak);
  const held = Math.ceil(state.held / TICK_RATE);
  const goal = Math.min(1, state.toward / goalOf(state.level));
  const key = [shownScore, combo, held, goal, state.level, app.best].join();
  if (key === notesKey && !now) return;
  notesKey = key;
  scoreEl.textContent = number(shownScore);
  const { best } = app;
  bestEl.hidden = best === 0;
  bestEl.textContent = state.score > best ? 'Kỷ lục mới!' : `Kỷ lục ${number(best)}`;
  bestEl.classList.toggle('beaten', state.score > best);
  const text = `×${combo}`;
  if (comboEl.textContent !== text) {
    comboEl.textContent = text;
    bump(comboEl);
  }
  comboEl.hidden = combo === 1;
  if (levelEl.textContent !== String(state.level)) {
    levelEl.textContent = String(state.level);
    bump(levelEl.parentElement as HTMLElement);
  }
  goalEl.style.transform = `scaleX(${goal})`;
  heldEl.hidden = held === 0;
  heldEl.textContent = `Đứng yên ${held}`;
}

/** `?demo&auto`: the computer plays. */
const auto = params.has('demo') && params.has('auto');
let autoAt = 0;
function autoplay(state: State) {
  const now = performance.now();
  if (now < autoAt || !canFire(state)) return;
  autoAt = now + 650;
  const input = choose(state, 300);
  if (input?.act === 'fire') setAim(input.aim);
  if (input) app.act(input);
}

function frame(state: State | null, dt: number, alpha: number) {
  if (!state) return;
  if (auto) autoplay(state);
  if (turning) setAim(aim + turning * KEY_SPEED * dt);
  if (early > performance.now() && canFire(state)) fire();
  const live = !app.ended && !app.runner.paused;
  const line = guide ? 99 : SHORT_GUIDE;
  view.draw({ state, alpha, dt: app.runner.paused ? 0 : dt, aim, guide: live ? line : 0 });
  drawNotes(state);
  hintEl.hidden = fired || !live || lesson.step >= 0;
  const now = performance.now();
  const lowest = yOf(state, state.top - state.rows.length + 1);
  if (live && LINE_Y - lowest < 1.7 * ROW_H && now - beatAt > BEAT_MS) {
    beatAt = now;
    sounds.play('danger');
  }
}

function setAim(next: number) {
  aim = Math.round(Math.max(-MAX_AIM, Math.min(MAX_AIM, next)));
}

function fire() {
  const { state } = app.runner;
  if (!state) return;
  if (!canFire(state)) {
    early = performance.now() + EARLY_MS;
    return;
  }
  early = 0;
  app.act({ act: 'fire', aim });
}

const swap = () => app.act({ act: 'swap' });

/** Aims at a point of the window; below the gun there is nothing to aim at. */
function aimAt(event: PointerEvent): { onGun: boolean } {
  const { x, y } = toBox(view.layout, event.clientX, event.clientY);
  const nearCup = Math.abs(x - CUP.x) < 1 && y > CUP.y - 1.1;
  const onGun = nearCup || (y > GUN_ZONE && Math.abs(x - GUN.x) < 1.6);
  if (!onGun && y < GUN.y - 0.2) {
    setAim((Math.atan2(x - GUN.x, GUN.y - y) * 18000) / Math.PI);
  }
  return { onGun };
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse') {
    if (event.button === 2 || aimAt(event).onGun) swap();
    else if (event.button === 0) fire();
    return;
  }
  if (!event.isPrimary) return;
  canvas.setPointerCapture(event.pointerId);
  aiming = !aimAt(event).onGun;
  if (!aiming) swap();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' || (aiming && event.isPrimary)) aimAt(event);
});
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerType === 'mouse' || !aiming || !event.isPrimary) return;
  aiming = false;
  if (!aimAt(event).onGun) fire();
});
canvas.addEventListener('pointercancel', () => {
  aiming = false;
});
addEventListener('contextmenu', (event) => event.preventDefault());

const TURN: Record<string, number> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
addEventListener('keydown', (event) => {
  if (event.code === 'Escape' || event.code === 'KeyP') {
    app.pause(!app.runner.paused);
    return;
  }
  if (app.runner.paused || event.target instanceof HTMLButtonElement) return;
  const turn = TURN[event.code];
  if (turn) turning = turn * (event.shiftKey ? 0.3 : 1);
  else if (event.repeat) return;
  else if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') fire();
  else if (event.code === 'ArrowDown' || event.code === 'KeyS') swap();
  else return;
  event.preventDefault();
});
addEventListener('keyup', (event) => {
  if (TURN[event.code]) turning = 0;
});
addEventListener('blur', () => {
  turning = 0;
});

pauseBtn.addEventListener('click', () => {
  app.pause(true);
  pauseBtn.blur();
});
byId('resume').addEventListener('click', () => app.pause(false));
byId('quit').addEventListener('click', () => {
  sheetEl.hidden = true;
  app.quit();
});

function resize() {
  view.resize(innerWidth, innerHeight);
  const { left, wide } = view.layout;
  document.body.classList.toggle('tall', !wide);
  document.body.style.setProperty('--side', `${Math.round(Math.min(260, left - 6))}px`);
}

async function open() {
  await Promise.all([document.fonts.load('700 40px Mali', 'DỄ VỠ')]).catch(() => {});
  view.dressGun();
  resize();
  pictures = view.pictures(96);
  if (params.has('splash')) {
    const { stage } = await import('./splash.js');
    stage(view);
    return;
  }
  addEventListener('resize', resize);
  app.start();
}
void open();

/** For the browser tests: where to tap, and how the run stands. */
(window as unknown as { banTrung: object }).banTrung = {
  at: (x: number, y: number) => toScreen(view.layout, x, y),
  state: () => app.runner.state,
};

const byTouch = matchMedia('(pointer: coarse)').matches;
/** A part of the egg box in the window, in eggs. */
const eggsBox = (x: number, y: number, w: number, h: number) => ({
  ...toScreen(view.layout, x, y),
  w: w * view.layout.unit,
  h: h * view.layout.unit,
});
const shooting = () => !!app.runner.state && !app.ended && !app.runner.paused;
const lesson = createGuide({
  id: 'ban-trung',
  known: () => app.best > 0,
  hold: app.wait,
  steps: [
    {
      text: byTouch ? 'Kéo để ngắm, thả tay để bắn.' : 'Di chuột để ngắm, bấm để bắn.',
      at: () => eggsBox(0, 0, WIDTH, LINE_Y),
      when: shooting,
      done: () => !!app.runner.state?.shot,
    },
    {
      text: 'Ba quả giống nhau chụm lại là vỡ.',
      at: () => eggsBox(0, 0, WIDTH, LINE_Y),
      when: () => shooting() && !app.runner.state?.shot,
    },
    {
      text: 'Chạm quả đang chờ để đổi.',
      at: () => boxAround(toScreen(view.layout, CUP.x, CUP.y), view.layout.unit * 1.6),
      when: () => shooting() && !app.runner.state?.shot,
      next: 'Đã hiểu',
      change: () => app.runner.state?.loaded,
    },
    {
      text: 'Đừng để quả nào chạm vạch đỏ.',
      at: () => eggsBox(0, LINE_Y - 0.4, WIDTH, 0.8),
      when: () => shooting() && !app.runner.state?.shot,
    },
  ],
});
