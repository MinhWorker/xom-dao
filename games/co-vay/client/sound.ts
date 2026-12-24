/** Cờ Vây's sound effects, played through Web Audio at the Hub's volume. */
import type { BridgeSettings } from '@xomdao/bridge';

/** Recorded takes of each sound (`scripts/sfx-record.mjs`), of which one plays at random. */
const TAKES = {
  stone: [
    new URL('../assets/stone.wav', import.meta.url).href,
    new URL('../assets/stone-2.wav', import.meta.url).href,
    new URL('../assets/stone-3.wav', import.meta.url).href,
  ],
  lid: [
    new URL('../assets/lid.wav', import.meta.url).href,
    new URL('../assets/lid-2.wav', import.meta.url).href,
    new URL('../assets/lid-3.wav', import.meta.url).href,
  ],
  stir: [new URL('../assets/stir.wav', import.meta.url).href],
  win: [new URL('../assets/win.wav', import.meta.url).href],
  lose: [new URL('../assets/lose.wav', import.meta.url).href],
};

export type Sound = keyof typeof TAKES;

/** Sounds whose pitch and loudness differ a little each time, as no two stones land alike. */
const VARIED: ReadonlySet<Sound> = new Set(['stone', 'lid', 'stir']);

export class Sounds {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private readonly buffers = new Map<Sound, AudioBuffer[]>();
  private readonly playing = new Set<AudioBufferSourceNode>();
  /** The take each sound played last, so that none plays twice in a row. */
  private readonly last = new Map<Sound, AudioBuffer>();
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

  /** Plays a sound `delay` ms from now, `loud` times as loud; dropped if audio is not available yet. */
  play(sound: Sound, delay = 0, loud = 1) {
    this.start();
    const { ctx, gain } = this;
    const takes = this.buffers.get(sound);
    if (!ctx || !gain || !takes?.length || this.hidden || this.level === 0) return;
    const fresh = takes.length > 1 ? takes.filter((take) => take !== this.last.get(sound)) : takes;
    const take = fresh[Math.floor(Math.random() * fresh.length)] as AudioBuffer;
    this.last.set(sound, take);
    const varied = VARIED.has(sound);
    const source = ctx.createBufferSource();
    source.buffer = take;
    source.playbackRate.value = varied ? 0.95 + Math.random() * 0.1 : 1;
    const volume = ctx.createGain();
    volume.gain.value = loud * (varied ? 0.88 + Math.random() * 0.12 : 1);
    source.connect(volume).connect(gain);
    source.onended = () => {
      this.playing.delete(source);
      volume.disconnect();
    };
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
    for (const [name, urls] of Object.entries(TAKES) as [Sound, string[]][])
      for (const url of urls)
        fetch(url)
          .then((response) => response.arrayBuffer())
          .then((data) => ctx.decodeAudioData(data))
          .then((buffer) => this.buffers.set(name, [...(this.buffers.get(name) ?? []), buffer]))
          .catch(() => {});
  }
}
