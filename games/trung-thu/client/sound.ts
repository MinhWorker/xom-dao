/** Câu Cá Trung Thu's sound effects, played through Web Audio at the Hub's volume. */
import type { BridgeSettings } from '@xomdao/bridge';

const FILES = {
  cast: new URL('../assets/cast.wav', import.meta.url).href,
  plop: new URL('../assets/plop.wav', import.meta.url).href,
  nibble: new URL('../assets/nibble.wav', import.meta.url).href,
  bite: new URL('../assets/bite.wav', import.meta.url).href,
  strike: new URL('../assets/strike.wav', import.meta.url).href,
  splash: new URL('../assets/splash.wav', import.meta.url).href,
  reel: new URL('../assets/reel.wav', import.meta.url).href,
  catch: new URL('../assets/catch.wav', import.meta.url).href,
  gold: new URL('../assets/gold.wav', import.meta.url).href,
  miss: new URL('../assets/miss.wav', import.meta.url).href,
  count: new URL('../assets/count.wav', import.meta.url).href,
  go: new URL('../assets/go.wav', import.meta.url).href,
  tick: new URL('../assets/tick.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
  lose: new URL('../assets/lose.wav', import.meta.url).href,
};
export type Sound = keyof typeof FILES;

/** The same sound twice within this long (ms) is one: together they would only be louder. */
const APART_MS = 40;

export interface Voice {
  /** From -1 (left) to 1 (right). */
  pan?: number;
  /** Speed, and with it pitch. */
  rate?: number;
  gain?: number;
  /** Starts this long from now (ms). */
  delay?: number;
}

export class Sounds {
  private readonly last = new Map<Sound, number>();
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private readonly buffers = new Map<Sound, AudioBuffer>();
  private readonly playing = new Set<AudioBufferSourceNode>();
  private level = 1;
  private hidden = false;

  constructor() {
    this.start();
    const unlock = () => {
      this.start();
      void this.ctx?.resume();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
  }

  /** Follows the Hub's master volume, mute and effects level. */
  apply(settings: BridgeSettings) {
    this.level = settings.muted ? 0 : settings.volume * (settings.effects ?? 1);
    this.gain?.gain.setValueAtTime(this.level, this.ctx?.currentTime ?? 0);
  }

  /** Silences everything while the tab is hidden, dropping sounds still due to play. */
  setHidden(hidden: boolean) {
    this.hidden = hidden;
    if (!hidden) {
      void this.ctx?.resume();
      return;
    }
    for (const source of this.playing) source.stop();
    this.playing.clear();
    void this.ctx?.suspend();
  }

  /** Plays a sound; dropped if audio is not available yet. */
  play(sound: Sound, { pan = 0, rate = 1, gain: loud = 1, delay = 0 }: Voice = {}) {
    this.start();
    const { ctx, gain } = this;
    const buffer = this.buffers.get(sound);
    if (!ctx || !gain || !buffer || this.hidden || this.level === 0) return;
    const now = performance.now();
    if (now - (this.last.get(sound) ?? -APART_MS) < APART_MS) return;
    this.last.set(sound, now);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const voice = ctx.createGain();
    voice.gain.value = loud;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    source.connect(voice).connect(side).connect(gain);
    source.onended = () => this.playing.delete(source);
    this.playing.add(source);
    source.start(ctx.currentTime + delay / 1000);
  }

  private start() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    const gain = ctx.createGain();
    gain.gain.value = this.level;
    gain.connect(ctx.destination);
    this.ctx = ctx;
    this.gain = gain;
    for (const [name, url] of Object.entries(FILES) as [Sound, string][]) {
      fetch(url)
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => this.buffers.set(name, buffer))
        .catch(() => {});
    }
  }
}
