/** Mậu Binh's sound effects, played through Web Audio at the Hub's volume. */
import type { BridgeSettings } from '@xomdao/bridge';

const FILES = {
  deal: new URL('../assets/deal.wav', import.meta.url).href,
  flip: new URL('../assets/flip.wav', import.meta.url).href,
  pick: new URL('../assets/pick.wav', import.meta.url).href,
  swap: new URL('../assets/swap.wav', import.meta.url).href,
  lay: new URL('../assets/lay.wav', import.meta.url).href,
  sweep: new URL('../assets/sweep.wav', import.meta.url).href,
  shuffle: new URL('../assets/shuffle.wav', import.meta.url).href,
  reveal: new URL('../assets/reveal.wav', import.meta.url).href,
  'chi-win': new URL('../assets/chi-win.wav', import.meta.url).href,
  'chi-lose': new URL('../assets/chi-lose.wav', import.meta.url).href,
  foul: new URL('../assets/foul.wav', import.meta.url).href,
  special: new URL('../assets/special.wav', import.meta.url).href,
  scoop: new URL('../assets/scoop.wav', import.meta.url).href,
  tick: new URL('../assets/tick.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
  lose: new URL('../assets/lose.wav', import.meta.url).href,
};
export type Sound = keyof typeof FILES;

export class Sounds {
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

  /** Plays a sound, `rate` times as high, `pan` from left (-1) to right; dropped if audio is
   * not available yet. */
  play(sound: Sound, { gain = 1, rate = 1, pan = 0 } = {}) {
    this.start();
    const { ctx, gain: out } = this;
    const buffer = this.buffers.get(sound);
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
    for (const [name, url] of Object.entries(FILES) as [Sound, string][]) {
      fetch(url)
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => this.buffers.set(name, buffer))
        .catch(() => {});
    }
  }
}
