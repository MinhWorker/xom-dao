/** Tam Quốc Sát's sound effects, played through Web Audio at the Hub's volume (made by `scripts/sfx.mjs`
 * and cut by `scripts/sfx-record.mjs`). */
import type { BridgeSettings } from '@xomdao/bridge';

const URLS = import.meta.glob('../assets/*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export type Sound =
  | 'arrows'
  | 'bad'
  | 'break'
  | 'chop'
  | 'clash'
  | 'deal'
  | 'dodge'
  | 'duel'
  | 'equip'
  | 'fall'
  | 'fire'
  | 'garden'
  | 'good'
  | 'gourd'
  | 'grain'
  | 'heal'
  | 'heart'
  | 'hit'
  | 'judge'
  | 'lose'
  | 'omen'
  | 'open'
  | 'play'
  | 'rope'
  | 'scene'
  | 'seal'
  | 'select'
  | 'skill'
  | 'stamp'
  | 'stampede'
  | 'stomp'
  | 'swing'
  | 'thunder'
  | 'tick'
  | 'turn'
  | 'ward'
  | 'win';

export class Sounds {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  /** A sound with several files (`hit`, `hit-2`) plays one of them, never the same twice in a row. */
  private readonly buffers = new Map<string, AudioBuffer[]>();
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

  /** Silences everything while the tab is hidden. */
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

  /** Plays a sound, `rate` times as high, `pan` from left (-1) to right. */
  play(sound: Sound, { gain = 1, rate = 1, pan = 0 } = {}) {
    this.start();
    const { ctx, gain: out } = this;
    const takes = this.buffers.get(sound) ?? [];
    const fresh = takes.length > 1 ? takes.filter((it) => it !== this.heard.get(sound)) : takes;
    const buffer = fresh[Math.floor(Math.random() * fresh.length)];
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

  private start() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    const gain = ctx.createGain();
    gain.gain.value = this.level;
    gain.connect(ctx.destination);
    this.ctx = ctx;
    this.gain = gain;
    for (const [path, url] of Object.entries(URLS)) {
      const name = path.replace(/^.*\/([a-z]+)(-\d+)?\.wav$/, '$1');
      const takes = this.buffers.get(name) ?? [];
      this.buffers.set(name, takes);
      fetch(url)
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => takes.push(buffer))
        .catch(() => {});
    }
  }
}
