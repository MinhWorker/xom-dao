/** What moves around each general, and the files of their paintings. */
import type { GeneralId, Realm } from '../server/game/generals.js';
import type { Rgb } from './painter.js';

const FILES = import.meta.glob('../assets/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
const file = (name: string) => FILES[`../assets/${name}.webp`] as string;
/** Eight layers of the painting (`scripts/tam-quoc-sat-art.mjs`). */
export const sheetOf = (id: GeneralId) => file(`general-${id}`);
/** The whole painting in one small picture. */
export const faceUrl = (id: GeneralId) => file(`face-${id}`);

export const rgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16) / 255,
  Number.parseInt(hex.slice(3, 5), 16) / 255,
  Number.parseInt(hex.slice(5, 7), 16) / 255,
];

/** The kinds of air the shader knows, by number. */
const AIR = { fire: 0, bolt: 1, smoke: 2, water: 3, stars: 4, wind: 5, lights: 6 } as const;
const aura = (air: keyof typeof AIR, hot: string, cool: string) => ({
  kind: AIR[air],
  hot: rgb(hot),
  cool: rgb(cool),
});

export const AURAS: Record<GeneralId, { kind: number; hot: Rgb; cool: Rgb }> = {
  'luu-bi': aura('lights', '#ffb27a', '#ffe9a0'),
  'quan-vu': aura('wind', '#a8ffb8', '#1fae62'),
  'truong-phi': aura('bolt', '#ff5a2a', '#ffd9a0'),
  'trieu-van': aura('wind', '#ffffff', '#58b8ff'),
  'gia-cat-luong': aura('stars', '#fff3c0', '#7fe0ff'),
  'tao-thao': aura('smoke', '#b48aff', '#3a3f9c'),
  'ha-hau-don': aura('fire', '#e8391c', '#ffb45a'),
  'ton-quyen': aura('water', '#4dffc0', '#1c8f86'),
  'chu-du': aura('fire', '#ff5a1c', '#ffd76a'),
  'ton-thuong-huong': aura('lights', '#ff7fa8', '#ffe0b0'),
  'lu-bo': aura('bolt', '#c23cff', '#ffd0ff'),
  'dieu-thuyen': aura('lights', '#ffa6dc', '#d8c4ff'),
};

export const REALM_COLORS: Record<Realm, string> = {
  thuc: '#d8482f',
  nguy: '#4c6fd0',
  ngo: '#23a084',
  quan: '#a05ac8',
};
