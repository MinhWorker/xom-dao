/** Xúc Xắc Nói Dối's sound effects, played through Web Audio at the Hub's volume. */
import type { BridgeSettings } from '@xomdao/bridge';

const FILES = {
  shake: new URL('../assets/shake.wav', import.meta.url).href,
  slam: new URL('../assets/slam.wav', import.meta.url).href,
  lift: new URL('../assets/lift.wav', import.meta.url).href,
  pick: new URL('../assets/pick.wav', import.meta.url).href,
  bid: new URL('../assets/bid.wav', import.meta.url).href,
  turn: new URL('../assets/turn.wav', import.meta.url).href,
  tick: new URL('../assets/tick.wav', import.meta.url).href,
  call: new URL('../assets/call.wav', import.meta.url).href,
  count: new URL('../assets/count.wav', import.meta.url).href,
  honest: new URL('../assets/honest.wav', import.meta.url).href,
  liar: new URL('../assets/liar.wav', import.meta.url).href,
  good: new URL('../assets/good.wav', import.meta.url).href,
  fling: new URL('../assets/fling.wav', import.meta.url).href,
  out: new URL('../assets/out.wav', import.meta.url).href,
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
