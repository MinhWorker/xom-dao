/** Ô Ăn Quan's sound effects, played through Web Audio at the Hub's volume. */
import type { BridgeSettings } from '@xomdao/bridge';

/** Each sound's takes, of which one is played at random. */
const FILES = {
  drop: [
    new URL('../assets/drop.wav', import.meta.url).href,
    new URL('../assets/drop-2.wav', import.meta.url).href,
    new URL('../assets/drop-3.wav', import.meta.url).href,
    new URL('../assets/drop-4.wav', import.meta.url).href,
  ],
  lift: [new URL('../assets/lift.wav', import.meta.url).href],
  take: [new URL('../assets/take.wav', import.meta.url).href],
  quan: [new URL('../assets/quan.wav', import.meta.url).href],
  pick: [new URL('../assets/pick.wav', import.meta.url).href],
  refused: [new URL('../assets/refused.wav', import.meta.url).href],
  win: [new URL('../assets/win.wav', import.meta.url).href],
  lose: [new URL('../assets/lose.wav', import.meta.url).href],
};

export type Sound = keyof typeof FILES;

export class Sounds {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private readonly buffers = new Map<Sound, AudioBuffer[]>();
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
    const takes = this.buffers.get(sound) ?? [];
    const buffer = takes[Math.floor(Math.random() * takes.length)];
    if (!ctx || !out || !buffer || this.hidden || this.level === 0) return;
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

  private start() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    const gain = ctx.createGain();
    gain.gain.value = this.level;
    gain.connect(ctx.destination);
    this.ctx = ctx;
    this.gain = gain;
    for (const [name, urls] of Object.entries(FILES) as [Sound, string[]][]) {
      this.buffers.set(name, []);
      for (const url of urls)
        fetch(url)
          .then((response) => response.arrayBuffer())
          .then((data) => ctx.decodeAudioData(data))
          .then((buffer) => this.buffers.get(name)?.push(buffer))
          .catch(() => {});
    }
  }
}
