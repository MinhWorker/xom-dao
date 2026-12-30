import { type BridgeSettings, createGameBridge } from '@xomdao/bridge';
import type { Run, SoloGame } from '../game.js';
import { SoloRunner } from './runner.js';

export interface SoloAppOptions<State, Input, Options, Event> {
  game: SoloGame<State, Input, Options, Event>;
  /** The options of a `?demo` run. */
  demoOptions: Options;
  /** A run is on screen: `fresh` at its first tick, else picked up where it was. */
  onRun(state: State, fresh: boolean): void;
  onEvent(event: Event): void;
  /** Every animation frame. `dt` is in seconds; `alpha` is `SoloRunner.alpha`. */
  onFrame(state: State | null, dt: number, alpha: number): void;
  /** The run ended (or, after a reload, had already: `replayed`). Call `finish()` when the ending has played. */
  onOver(state: State, replayed: boolean): void;
  onPause(paused: boolean): void;
  onSettings(settings: BridgeSettings): void;
  /** The tab was hidden or shown. */
  onHidden(hidden: boolean): void;
  /**
   * The run goes on while the tab is hidden and right after a reload, instead of pausing: for a
   * Game that is left to itself.
   */
  background?: boolean;
}

/** How often a hidden tab plays on (browsers slow it down further), and the most it catches up at once (ms). */
const HIDDEN_MS = 1000;
const CATCH_UP_MS = 120_000;
/** While held, how long a Game still draws after its window or settings changed (ms). */
const REDRAW_MS = 500;

/** Stops a page's CSS animations while the Hub's menu is open. */
function stillPage() {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('*, ::before, ::after { animation-play-state: paused !important; }');
  return sheet;
}

interface MatchPush<State> {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  outcome?: 'settled' | 'aborted' | 'saved';
  view?: Run<State>;
}

/**
 * Everything around a one-player Game's screen: the Bridge, the runner, the frame loop, pausing
 * (by hand, when the tab is hidden, and after a reload) and ending. The Game draws and takes taps.
 * While the Hub's menu is open the run and its picture stand still, `background` or not, and go on
 * by themselves once it closes; the Game hears nothing of it.
 *
 * `?demo[=seed]` plays with no Hub and no server, and starts a new run after each.
 */
export function createSoloApp<State, Input, Options, Event>(
  options: SoloAppOptions<State, Input, Options, Event>,
) {
  const { game } = options;
  const demo = new URLSearchParams(location.search).get('demo');
  let best = 0;
  let ended = false;
  let quitting = false;
  let matchId: string | null = null;

  const bridge =
    demo === null
      ? createGameBridge({
          onInit(init) {
            best = init.best ?? 0;
            matchId = null;
            applySettings(init.settings);
            // Between two Matches: the next may go on from the very run just left.
            if (init.match) receive(init.match as Run<State>);
            else runner.clear();
          },
          onMessage(event, data) {
            if (event !== 'match:state') return;
            const push = data as MatchPush<State>;
            if (matchId !== null && push.matchId !== matchId) ended = false;
            matchId = push.matchId;
            if (push.view) receive(push.view);
            if (push.status === 'over') {
              runner.close();
              if (push.outcome === 'saved' || push.outcome === 'aborted') {
                ended = true;
                bridge?.done();
              } else end(false);
            }
          },
          onSettings: applySettings,
          onVisibility(hidden) {
            options.onHidden(hidden);
            if (hidden && !options.background) pause(true);
          },
          onMenu: hold,
        })
      : null;

  const runner = new SoloRunner<State, Input, Options, Event>(game, {
    ...(bridge && { send: (batch) => bridge.send('play', batch) }),
    ...(options.background && { maxFrameMs: CATCH_UP_MS }),
    onEvent: options.onEvent,
    onReset() {
      redraw();
      if (runner.state) options.onRun(runner.state, false);
    },
  });

  const still = stillPage();
  let drawUntil = 0;
  /** Lets a held Game draw what has just changed. */
  function redraw() {
    drawUntil = performance.now() + REDRAW_MS;
  }

  /** The Hub's menu is open. */
  let menu = false;
  /** The Game's guide has something to read. */
  let reading = false;

  function hold(held: boolean) {
    if (menu === held) return;
    menu = held;
    runner.held = menu || reading;
    document.adoptedStyleSheets = held
      ? [...document.adoptedStyleSheets, still]
      : document.adoptedStyleSheets.filter((sheet) => sheet !== still);
  }

  function applySettings(settings: BridgeSettings) {
    redraw();
    options.onSettings(settings);
  }

  function receive(run: Run<State>) {
    if (!runner.receive(run) || !runner.state) return;
    begin(runner.state, run.tick === 0);
  }

  function begin(state: State, fresh: boolean) {
    ended = false;
    quitting = false;
    redraw();
    options.onRun(state, fresh);
    if (game.over(state)) end(true);
    else pause(!fresh && !options.background);
  }

  function pause(paused: boolean) {
    if (paused && (!runner.state || runner.over || ended)) return;
    if (runner.paused === paused) return;
    runner.paused = paused;
    options.onPause(paused);
  }

  function end(replayed: boolean) {
    if (ended || !runner.state) return;
    ended = true;
    if (runner.paused) {
      runner.paused = false;
      options.onPause(false);
    }
    options.onOver(runner.state, replayed);
  }

  function playDemo(seed: number) {
    runner.load({ seed, tick: 0, state: game.start(seed, options.demoOptions) });
    if (runner.state) begin(runner.state, true);
  }

  let before = performance.now();
  function frame(now: number) {
    requestAnimationFrame(frame);
    play(now);
  }

  function play(now: number) {
    const ms = Math.max(0, now - before);
    before = now;
    if (!ended) runner.advance(ms);
    else if (!runner.settled) runner.advance(ms);
    if (runner.over) end(false);
    if (menu && now > drawUntil) return;
    options.onFrame(runner.state, menu ? 0 : Math.min(ms, 100) / 1000, runner.alpha);
  }

  return {
    runner,
    /** The account's best score before this run; 0 without one. */
    get best() {
      return best;
    },
    get ended() {
      return ended;
    },
    act: (input: Input) => !ended && !quitting && runner.act(input),
    pause,
    /** Stops the run's time, not its picture, while the guide has something to read: `createGuide`'s `hold`. */
    wait(held: boolean) {
      reading = held;
      runner.held = menu || reading;
    },
    /** Ends the run here, with the points it has. */
    quit() {
      if (ended || quitting) return;
      quitting = true;
      if (!bridge) {
        end(false);
        return;
      }
      const ask = () => {
        if (ended) return;
        // Everything played counts, so the server first gets the rest of it.
        if (!runner.settled) window.setTimeout(ask, 60);
        else bridge.send('quit', {}).catch(() => window.setTimeout(ask, 1000));
      };
      ask();
    },
    /** The ending has played out: the Hub shows the result. */
    finish() {
      if (bridge) bridge.done();
      else {
        best = Math.max(best, runner.state ? game.score(runner.state) : 0);
        playDemo((runner.seed ?? 0) + 1);
      }
    },
    /** Call once the Game can draw. */
    start() {
      requestAnimationFrame(frame);
      window.addEventListener('resize', redraw);
      if (options.background) {
        window.setInterval(() => document.hidden && play(performance.now()), HIDDEN_MS);
      }
      if (bridge) bridge.ready();
      else playDemo(Number(demo) || 7);
    },
  };
}
