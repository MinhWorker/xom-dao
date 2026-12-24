/** A Game's short sounds, played through Web Audio at the Hub's volume. */
import type { BridgeSettings } from '@xomdao/bridge';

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

/**
 * `new Sounds({ pop: new URL('../assets/pop.wav', import.meta.url).href })`. A sound with several
 * files plays one of them at random, never the same twice in a row.
 */
export class Sounds<Sound extends string> {
  private readonly last = new Map<Sound, number>();
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private readonly buffers = new Map<Sound, AudioBuffer[]>();
  private readonly heard = new Map<Sound, AudioBuffer>();
  private readonly playing = new Set<AudioBufferSourceNode>();
  private level = 1;
  private hidden = false;

  constructor(private readonly files: Record<Sound, string | readonly string[]>) {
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
    const buffer = this.pick(sound);
    if (!ctx || !gain || !buffer || this.hidden || this.level === 0) return;
    const now = performance.now();
    if (now - (this.last.get(sound) ?? -APART_MS) < APART_MS) return;
    this.last.set(sound, now);
    this.heard.set(sound, buffer);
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
    for (const [name, urls] of Object.entries(this.files) as [Sound, string | string[]][]) {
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
