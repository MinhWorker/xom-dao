import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type AnyManifest, ISLANDS, parseManifest } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import { checkEmblem, EMBLEM_MAX_BYTES, emblemProblems } from './emblem.js';

const svg = (body: string, root = 'viewBox="0 0 64 64"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${root}>${body}</svg>`;

describe('emblemProblems', () => {
  it('takes one colour, currentColor, in attributes and styles', () => {
    expect(
      emblemProblems(svg('<path d="M0 0h64v64z" fill="currentColor" stroke="none"/>')),
    ).toEqual([]);
    const styled = svg('<g style="fill: currentColor"><rect width="8" height="8"/></g>');
    expect(emblemProblems(`<?xml version="1.0"?>\n${styled}`)).toEqual([]);
  });

  it('refuses other colours, wherever they are', () => {
    const painted = svg(
      '<path fill="currentColor" stroke="#fff"/><g style="fill:red;opacity:.5"/>',
    );
    expect(emblemProblems(painted)).toEqual(['paints only with currentColor, not #fff, red']);
    expect(emblemProblems(svg('<path d="M0 0h8v8z"/>'))).toEqual(['must paint with currentColor']);
  });

  it('refuses what is not a plain, small SVG', () => {
    expect(emblemProblems('<png/>')).toEqual(['must start with <svg>']);
    expect(emblemProblems(svg('<path fill="currentColor"/>', 'width="64"'))).toEqual([
      'needs a viewBox on <svg>',
    ]);
    const extras = svg(
      '<style>path{fill:blue}</style><image href="a.png"/><path fill="currentColor"/>',
    );
    expect(emblemProblems(extras)).toEqual(['must not have <style>', 'must not have <image>']);
    const big = svg(`<path fill="currentColor" d="${'M0 0'.repeat(EMBLEM_MAX_BYTES / 4)}"/>`);
    expect(emblemProblems(big)[0]).toMatch(/^is 16\.\d KB: at most 16 KB$/);
  });
});

describe("the Hub's and the Islands' Emblems", () => {
  const emblems = join(import.meta.dirname, '../../../apps/hub/src/emblems');

  it.each(['hub', ...ISLANDS])('%s.svg follows the Emblem contract', (name) => {
    expect(emblemProblems(readFileSync(join(emblems, `${name}.svg`), 'utf8'))).toEqual([]);
  });
});

describe("the Games' manifests and Emblems", () => {
  const games = join(import.meta.dirname, '../../../games');
  const ids = readdirSync(games).filter((id) => existsSync(join(games, id, 'manifest.ts')));
  const load = async (id: string) =>
    (await import(join(games, id, 'manifest.ts'))).default as AnyManifest;

  it('fill every Island, with the soon Games', async () => {
    const manifests = await Promise.all(ids.map(load));
    expect(manifests.filter((m) => m.status === 'soon')).toHaveLength(0);
    expect(new Set(manifests.map((m) => m.island))).toEqual(new Set(ISLANDS));
  });

  it('put every Game for one player, and no other, on Một Mình', async () => {
    const made = (await Promise.all(ids.map(load))).filter((m) => m.status !== 'soon');
    const solo = made.filter((m) => m.maxPlayers === 1).map((m) => m.id);
    expect(made.filter((m) => m.island === 'mot-minh').map((m) => m.id)).toEqual(solo);
  });

  it.each(ids)('%s has a valid manifest named after its folder and an Emblem', async (id) => {
    const manifest = await load(id);
    expect(parseManifest(manifest).success).toBe(true);
    expect(manifest.id).toBe(id);
    expect(checkEmblem(join(games, id))).toEqual([]);
  });

  it.each(ids)('%s, when soon, has only its manifest and Emblem', async (id) => {
    if ((await load(id)).status !== 'soon') return;
    const folder = join(games, id);
    const files = readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))
      .filter((file) => !/^(node_modules|dist)\b/.test(file) && !file.endsWith('.tsbuildinfo'));
    expect(files.sort()).toEqual(['hub/emblem.svg', 'manifest.ts']);
  });
});

describe('every Emblem, as the Hub inlines them on one page', () => {
  const root = join(import.meta.dirname, '../../..');
  const games = join(root, 'games');
  const files = [
    ...['hub', ...ISLANDS].map((name) => join(root, 'apps/hub/src/emblems', `${name}.svg`)),
    ...readdirSync(games)
      .map((id) => join(games, id, 'hub/emblem.svg'))
      .filter((file) => existsSync(file)),
  ];

  it.each(files)('%s is drawn on the 64-unit grid', (file) => {
    expect(readFileSync(file, 'utf8')).toMatch(/<svg[^>]*\sviewBox="0 0 64 64"/);
  });

  it('share no id, so one clip path never cuts another Emblem', () => {
    const ids = files.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]),
    );
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});
