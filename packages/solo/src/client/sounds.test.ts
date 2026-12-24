import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sounds } from './sounds.js';

const played: unknown[] = [];

const node = () => ({
  gain: { value: 1, setValueAtTime: () => {} },
  pan: { value: 0 },
  playbackRate: { value: 1 },
  connect: (next: unknown) => next,
});

class FakeAudioContext {
  currentTime = 0;
  destination = {};
  createGain = node;
  createStereoPanner = node;
  createBufferSource = () => ({
    ...node(),
    buffer: null as unknown,
    start() {
      played.push(this.buffer);
    },
  });
  decodeAudioData = async (data: unknown) => data;
}

describe('Sounds', () => {
  let now = 0;

  beforeEach(() => {
    played.length = 0;
    now = 0;
    vi.stubGlobal('window', { addEventListener: () => {} });
    vi.stubGlobal('AudioContext', FakeAudioContext);
    vi.stubGlobal('fetch', async (url: string) => {
      if (url === 'missing') throw new Error('no such file');
      return { arrayBuffer: async () => url };
    });
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const ready = () => new Promise((done) => setTimeout(done, 0));

  it('plays every take of a sound, never the same twice in a row', async () => {
    const sounds = new Sounds({ dig: ['a', 'b', 'c'] });
    await ready();
    for (let i = 0; i < 60; i++) {
      now += 100;
      sounds.play('dig');
    }
    expect(new Set(played)).toEqual(new Set(['a', 'b', 'c']));
    expect(played.every((take, i) => take !== played[i - 1])).toBe(true);
  });

  it('plays a sound of one file each time, and one whose other file is missing', async () => {
    const sounds = new Sounds({ dig: 'a', cut: ['b', 'missing'] });
    await ready();
    for (const sound of ['dig', 'cut', 'dig', 'cut'] as const) {
      now += 100;
      sounds.play(sound);
    }
    expect(played).toEqual(['a', 'b', 'a', 'b']);
  });

  it('plays two of the same sound at once as one', async () => {
    const sounds = new Sounds({ dig: ['a', 'b'] });
    await ready();
    now = 100;
    sounds.play('dig');
    sounds.play('dig');
    expect(played).toHaveLength(1);
  });
});
