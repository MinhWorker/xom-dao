// Records the sound effects that code can't synthesize well (blasts, crowds, beasts, water, tools)
// with ElevenLabs, as mono 16-bit WAV:
//   node scripts/sfx-record.mjs ask <recording>...    asks for one more take of each, into .dev/sfx/
//   node scripts/sfx-record.mjs cut [game]...         cuts the games' sounds from the takes there
// `ask` spends the owner's credits (20 a second) and stops at SFX_BUDGET (default 500) for all that is in
// .dev/sfx/, so look first for a recording that will do. It reads the key from ELEVENLABS_API_KEY.
// No two takes are alike: without the takes in .dev/sfx/, `cut` can't make the same files again.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECORDINGS, SOUNDS } from './lib/sfx-prompts.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const RAW = resolve(ROOT, '.dev/sfx');
const RATE = 44100;
const MODEL = 'eleven_text_to_sound_v3';
const API = 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128';

const CREDITS_PER_SECOND = 20;

/** Credits spent on the takes in .dev/sfx/. */
const spent = () =>
  readdirSync(RAW)
    .map((file) => RECORDINGS[file.replace(/-\d+\.mp3$/, '')]?.seconds ?? 0)
    .reduce((a, b) => a + b, 0) * CREDITS_PER_SECOND;

async function ask(name) {
  const recording = RECORDINGS[name];
  if (!recording) throw new Error(`no recording "${name}" in scripts/lib/sfx-prompts.mjs`);
  const budget = Number(process.env.SFX_BUDGET ?? 500);
  const cost = recording.seconds * CREDITS_PER_SECOND;
  if (spent() + cost > budget)
    throw new Error(
      `${name} costs ${cost} credits: over SFX_BUDGET (${spent()} of ${budget} spent)`,
    );
  const response = await fetch(API, {
    method: 'POST',
    headers: {
      'xi-api-key': process.env.ELEVENLABS_API_KEY,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      text: recording.say,
      duration_seconds: recording.seconds,
      prompt_influence: 0.5,
      model_id: MODEL,
    }),
  });
  if (!response.ok)
    throw new Error(`${name}: ${response.status} ${(await response.text()).slice(0, 400)}`);
  let take = 1;
  while (existsSync(resolve(RAW, `${name}-${take}.mp3`))) take++;
  writeFileSync(resolve(RAW, `${name}-${take}.mp3`), Buffer.from(await response.arrayBuffer()));
  console.log(`asked for ${name}, take ${take}`);
}

function decode(path) {
  const { stdout, status, stderr } = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  );
  if (status !== 0) throw new Error(`ffmpeg can't read ${path}: ${stderr}`);
  return new Float32Array(
    stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length),
  );
}

const db = (gain) => 20 * Math.log10(gain + 1e-9);

/** The RMS (dB) of the loudest `seconds` of a sound. */
function loudest(samples, seconds = 0.1) {
  const width = Math.min(samples.length, Math.round(seconds * RATE));
  let sum = 0;
  let max = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] ** 2;
    if (i >= width) sum -= samples[i - width] ** 2;
    if (i >= width - 1) max = Math.max(max, sum);
  }
  return db(Math.sqrt(max / width));
}

/** Leaves low peaks alone and rounds off what would clip. */
const limit = (x) =>
  Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((Math.abs(x) - 0.7) / 0.25));

/** Takes out what lies below `freq` (Hz), 12 dB an octave: a phone can't play it, and it eats the loudness. */
function highpass(samples, freq) {
  if (!freq) return samples;
  const k = Math.exp((-2 * Math.PI * freq) / RATE);
  for (let pass = 0; pass < 2; pass++) {
    let last = 0;
    let y = 0;
    for (let i = 0; i < samples.length; i++) {
      const x = samples[i];
      y = k * (y + x - last);
      last = x;
      samples[i] = y;
    }
  }
  return samples;
}

/** Where a recording's first sound starts. */
function onset(samples) {
  let peak = 0;
  for (const x of samples) peak = Math.max(peak, Math.abs(x));
  return samples.findIndex((x) => Math.abs(x) > peak * 0.03);
}

/** Mixes `over` into `samples`, as loud and starting together. */
function layOver(samples, over) {
  const gain = 10 ** ((loudest(samples) - loudest(over)) / 20);
  const shift = onset(over) - onset(samples);
  for (let i = 0; i < samples.length; i++) samples[i] += (over[i + shift] ?? 0) * gain;
}

/** From the first sound on, `long` seconds at most, its loudest 100 ms at `loud` dB. */
function cut(
  raw,
  {
    long,
    loud,
    from = 0,
    above = 0,
    over = null,
    reverse = false,
    fade = Math.min(0.25, long / 3),
  },
) {
  const samples = highpass(raw.slice(Math.round(from * RATE)), above);
  if (over) layOver(samples, over);
  if (reverse) samples.reverse();
  let peak = 0;
  for (const x of samples) peak = Math.max(peak, Math.abs(x));
  const start = Math.max(0, onset(samples) - Math.round(0.003 * RATE));
  let end = Math.min(samples.length, start + Math.round(long * RATE));
  while (end > start + 1 && Math.abs(samples[end - 1]) < peak * 0.004) end--;
  const out = samples.slice(start, end);
  const rise = Math.round(0.002 * RATE);
  const fall = Math.min(out.length, Math.round(fade * RATE));
  for (let i = 0; i < out.length; i++) {
    const left = out.length - 1 - i;
    out[i] *= Math.min(1, i / rise) * (left < fall ? (left / fall) ** 1.5 : 1);
  }
  const gain = 10 ** ((loud - loudest(out)) / 20);
  for (let i = 0; i < out.length; i++) out[i] = limit(out[i] * gain);
  return out;
}

function wav(path, samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (const [i, x] of samples.entries()) data.writeInt16LE(Math.round(x * 32767), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  writeFileSync(resolve(ROOT, path), Buffer.concat([head, data]));
  console.log(
    `wrote ${path} (${(samples.length / RATE).toFixed(2)} s, ${loudest(samples).toFixed(1)} dB)`,
  );
}

const [job, ...names] = process.argv.slice(2);
mkdirSync(RAW, { recursive: true });
if (job === 'ask') for (const name of names) await ask(name);
else if (job === 'cut')
  for (const game of names.length ? names : Object.keys(SOUNDS))
    for (const [name, { takes, ...recipe }] of Object.entries(SOUNDS[game]))
      takes.forEach(([take, own], i) => {
        const file = i === 0 ? name : `${name}-${i + 1}`;
        const raw = decode(resolve(RAW, `${take}.mp3`));
        const over = own?.over ? decode(resolve(RAW, `${own.over}.mp3`)) : null;
        wav(`games/${game}/assets/${file}.wav`, cut(raw, { ...recipe, ...own, over }));
      });
else throw new Error('usage: sfx-record.mjs ask <recording>... | cut [game]...');
