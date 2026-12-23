/** Cá Ngựa's sound effects, played through Web Audio at the Hub's volume. */
import type { BridgeSettings } from '@xomdao/bridge';

const FILES = {
  die: new URL('../assets/die.wav', import.meta.url).href,
  'dice-six': new URL('../assets/dice-six.wav', import.meta.url).href,
  'token-select': new URL('../assets/token-select.wav', import.meta.url).href,
  hoof: new URL('../assets/hoof.wav', import.meta.url).href,
  leap: new URL('../assets/leap.wav', import.meta.url).href,
  kick: new URL('../assets/kick.wav', import.meta.url).href,
  home: new URL('../assets/home.wav', import.meta.url).href,
  finish: new URL('../assets/finish.wav', import.meta.url).href,
  drop: new URL('../assets/drop.wav', import.meta.url).href,
  rocket: new URL('../assets/rocket.wav', import.meta.url).href,
  turn: new URL('../assets/turn.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
  lose: new URL('../assets/lose.wav', import.meta.url).href,
  'no-move': new URL('../assets/no-move.wav', import.meta.url).href,
  'game-start': new URL('../assets/game-start.wav', import.meta.url).href,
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

  /** Plays what is heard of a movement: as loud as it is hard, and never twice at one pitch. */
  cue(sound: Sound, power: number, delay: number) {
    this.play(sound, delay, Math.min(1, 0.2 + power * 0.8), 0.93 + Math.random() * 0.14);
  }

  /** Plays a sound `delay` ms from now; dropped if audio is not available yet. */
  play(sound: Sound, delay = 0, loud = 1, pitch = 1) {
    this.start();
    const { ctx, gain } = this;
    const buffer = this.buffers.get(sound);
    if (!ctx || !gain || !buffer || this.hidden || this.level === 0) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const own = ctx.createGain();
    own.gain.value = loud;
    source.connect(own).connect(gain);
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
