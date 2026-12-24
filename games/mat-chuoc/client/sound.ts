/** Mạt Chược's sound effects, played through Web Audio at the Hub's volume (recorded by
 * `scripts/sfx-record.mjs`; `tick` made by `scripts/sfx.mjs`). */
import type { BridgeSettings } from '@xomdao/bridge';

/** A sound with several files plays one of them at random, never the same twice in a row. */
const FILES = {
  draw: [
    new URL('../assets/draw.wav', import.meta.url).href,
    new URL('../assets/draw-2.wav', import.meta.url).href,
  ],
  throw: [
    new URL('../assets/throw.wav', import.meta.url).href,
    new URL('../assets/throw-2.wav', import.meta.url).href,
    new URL('../assets/throw-3.wav', import.meta.url).href,
    new URL('../assets/throw-4.wav', import.meta.url).href,
  ],
  take: [
    new URL('../assets/take.wav', import.meta.url).href,
    new URL('../assets/take-2.wav', import.meta.url).href,
    new URL('../assets/take-3.wav', import.meta.url).href,
  ],
  shuffle: [
    new URL('../assets/shuffle.wav', import.meta.url).href,
    new URL('../assets/shuffle-2.wav', import.meta.url).href,
  ],
  deal: [
    new URL('../assets/deal.wav', import.meta.url).href,
    new URL('../assets/deal-2.wav', import.meta.url).href,
    new URL('../assets/deal-3.wav', import.meta.url).href,
  ],
  reveal: [
    new URL('../assets/reveal.wav', import.meta.url).href,
    new URL('../assets/reveal-2.wav', import.meta.url).href,
  ],
  flower: [
    new URL('../assets/flower.wav', import.meta.url).href,
    new URL('../assets/flower-2.wav', import.meta.url).href,
    new URL('../assets/flower-3.wav', import.meta.url).href,
  ],
  select: [
    new URL('../assets/select.wav', import.meta.url).href,
    new URL('../assets/select-2.wav', import.meta.url).href,
  ],
  call: new URL('../assets/call.wav', import.meta.url).href,
  ready: new URL('../assets/ready.wav', import.meta.url).href,
  win: [
    new URL('../assets/win.wav', import.meta.url).href,
    new URL('../assets/win-2.wav', import.meta.url).href,
    new URL('../assets/win-3.wav', import.meta.url).href,
  ],
  lose: [
    new URL('../assets/lose.wav', import.meta.url).href,
    new URL('../assets/lose-2.wav', import.meta.url).href,
  ],
  drawn: new URL('../assets/drawn.wav', import.meta.url).href,
  tick: new URL('../assets/tick.wav', import.meta.url).href,
  pay: [
    new URL('../assets/pay.wav', import.meta.url).href,
    new URL('../assets/pay-2.wav', import.meta.url).href,
  ],
};
export type Sound = keyof typeof FILES;

export class Sounds {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private readonly buffers = new Map<Sound, AudioBuffer[]>();
  private readonly heard = new Map<Sound, AudioBuffer>();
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

  /** Plays a sound, `rate` times as high, `pan` from left (-1) to right; dropped if audio is
   * not available yet. */
  play(sound: Sound, { gain = 1, rate = 1, pan = 0 } = {}) {
    this.start();
    const { ctx, gain: out } = this;
    const buffer = this.pick(sound);
    if (!ctx || !out || !buffer || this.hidden || this.level === 0) return;
    this.heard.set(sound, buffer);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const volume = ctx.createGain();
    volume.gain.value = gain;
    const side = ctx.createStereoPanner();
    side.pan.value = Math.min(1, Math.max(-1, pan));
    source.connect(volume).connect(side).connect(out);
    source.onended = () => this.playing.delete(source);
    this.playing.add(source);
    source.start();
  }

  private pick(sound: Sound) {
    const takes = this.buffers.get(sound) ?? [];
    const fresh = takes.length > 1 ? takes.filter((it) => it !== this.heard.get(sound)) : takes;
    return fresh[Math.floor(Math.random() * fresh.length)];
  }

  private start() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    const gain = ctx.createGain();
    gain.gain.value = this.level;
    gain.connect(ctx.destination);
    this.ctx = ctx;
    this.gain = gain;
    for (const [name, urls] of Object.entries(FILES) as [Sound, string | string[]][]) {
      const takes: AudioBuffer[] = [];
      this.buffers.set(name, takes);
      for (const url of [urls].flat())
        fetch(url)
          .then((response) => response.arrayBuffer())
          .then((data) => ctx.decodeAudioData(data))
          .then((buffer) => takes.push(buffer))
          .catch(() => {});
    }
  }
}
