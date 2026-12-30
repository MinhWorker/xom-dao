/**
 * A Game's guide: the few steps that teach a new player by darkening the screen around the thing
 * to touch, with one short line of text. A client lists the steps once, at its start:
 *
 *   createGuide({
 *     id: 'caro',
 *     steps: [
 *       { text: 'Chạm một ô để đánh dấu của bạn.', at: () => cellBox(7, 7), when: myTurn, change: () => marks() },
 *       { text: 'Nối 5 dấu liền nhau là thắng.' },
 *     ],
 *   });
 *
 * Each frame the guide looks at its current step. It shows once `when` holds and `at` is there, and
 * hides, blocking nothing, while they do not. It is over once `done` holds or `change` gives another
 * value than when the step was first shown; a step with neither has a button to go on.
 *
 * How far a player got is kept on their device, so a guide is seen once; `known` spares it to
 * a player who is clearly past it. With `?demo` or `?harness` in the address there is no guide, unless
 * `?guide` asks for one, `?guide=<n>` from its step n on: that one always shows and leaves no trace.
 */
import { createSpotlight, type LightBox, type LightStep } from './spotlight.js';

/** `hand` and `side` are the spotlight's. */
export interface GuideStep extends Pick<LightStep, 'hand' | 'side' | 'open'> {
  /** One short Vietnamese sentence. */
  text: string | (() => string);
  /**
   * What to light: CSS selectors, or boxes measured each frame. While none of them is on screen the
   * step waits. Without `at` the text stands alone.
   */
  at?: string | readonly string[] | (() => LightBox | readonly LightBox[] | null);
  /** The step waits, unseen, until this holds, and again whenever it stops holding. */
  when?(): unknown;
  /** The player has done it. */
  done?(): unknown;
  /** The player has done it once this is not what it was when the step was first shown. */
  change?(): unknown;
  /** The words on the button that goes on; given beside `done` or `change`, either ends the step. */
  next?: string;
}

export interface GuideOptions {
  /** The Game's id. */
  id: string;
  steps: readonly GuideStep[];
  /** The player needs no guide: they are past what it teaches. Asked until the first step shows. */
  known?(): unknown;
  /** Called with true while a step waits for its button, so that a Game that runs on can stand still. */
  hold?(held: boolean): void;
}

export interface Guide {
  /** The step on screen, or -1. */
  readonly step: number;
  stop(): void;
}

const NEXT = 'Tiếp';
const LAST = 'Chơi thôi';
const DONE = 'done';
export const guideKey = (id: string) => `xomdao:guide:${id}`;

const read = (id: string) => {
  try {
    return localStorage.getItem(guideKey(id));
  } catch {
    return null;
  }
};
const write = (id: string, value: string) => {
  try {
    localStorage.setItem(guideKey(id), value);
  } catch {
    // Storage can be blocked; the guide then comes back the next time.
  }
};

/** The boxes on screen that a step lights, or null while there are none. */
function boxesOf(at: NonNullable<GuideStep['at']>): LightBox[] | null {
  const found =
    typeof at === 'function'
      ? [at() ?? []].flat()
      : [at].flat().flatMap((selector) =>
          [...document.querySelectorAll(selector)].map((el) => {
            const { left: x, top: y, width: w, height: h } = el.getBoundingClientRect();
            return { x, y, w, h };
          }),
        );
  const seen = found.filter(({ w, h }) => w > 0 && h > 0);
  return seen.length ? seen : null;
}

const IDLE: Guide = { step: -1, stop() {} };

export function createGuide({ id, steps, known, hold }: GuideOptions): Guide {
  const query = new URLSearchParams(location.search);
  const forced = query.has('guide');
  if (!forced && (query.has('demo') || query.has('harness') || query.has('splash'))) return IDLE;
  const kept = forced ? query.get('guide') : read(id);
  if (kept === DONE && !forced) return IDLE;

  let at = Math.min(Math.max(0, Number(kept) || 0), steps.length - 1);
  let shown = false;
  let started = false;
  let held = false;
  let raf = 0;
  /** What `change` gave when the step was first shown. */
  let before: { value: unknown } | null = null;

  const light = createSpotlight({ onSkip: stop });

  function setHeld(now: boolean) {
    if (held === now) return;
    held = now;
    hold?.(now);
  }

  function hide() {
    if (shown) light.show(null);
    shown = false;
    setHeld(false);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = -1;
    hide();
    if (!forced) write(id, DONE);
  }

  function advance() {
    hide();
    before = null;
    at++;
    if (at >= steps.length) stop();
    else if (!forced) write(id, String(at));
  }

  const finished = (step: GuideStep) =>
    !!step.done?.() || (!!before && !!step.change && step.change() !== before.value);

  function look() {
    if (raf < 0) return;
    raf = requestAnimationFrame(look);
    if (!started && !forced && known?.()) {
      stop();
      return;
    }
    const step = steps[at];
    if (!step) return;
    if (finished(step)) {
      advance();
      return;
    }
    const { at: target } = step;
    if ((step.when && !step.when()) || (target && !boxesOf(target))) {
      hide();
      return;
    }
    if (shown) return;
    shown = started = true;
    if (step.change && !before) before = { value: step.change() };
    const waits = !step.done && !step.change;
    const next = step.next ?? (waits ? (at === steps.length - 1 ? LAST : NEXT) : undefined);
    light.show({
      id: `${id}-${at}`,
      text: typeof step.text === 'string' ? step.text : step.text(),
      ...(target && { at: () => boxesOf(target) }),
      ...(step.open && { open: true }),
      ...(step.side && { side: step.side }),
      ...(step.hand !== undefined && { hand: step.hand }),
      ...(next && { next, onNext: advance }),
    });
    setHeld(waits && !step.open);
  }
  raf = requestAnimationFrame(look);

  return {
    get step() {
      return shown ? at : -1;
    },
    stop,
  };
}

/** The box `w` × `h` around a point of the window: what a step lights of a canvas. */
export const boxAround = ({ x, y }: { x: number; y: number }, w: number, h = w) => ({
  x: x - w / 2,
  y: y - h / 2,
  w,
  h,
});

/** The box over all of `points`, `pad` larger on every side: a board by its corner cells. */
export function boxOver(points: readonly { x: number; y: number }[], pad = 0) {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [x, y] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

/** The least distance between any two of `points`: how large the cells of a board are in the window. */
export function gapOf(points: readonly { x: number; y: number }[]) {
  let least = Number.POSITIVE_INFINITY;
  for (const [i, a] of points.entries())
    for (const b of points.slice(i + 1)) least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y));
  return least;
}
