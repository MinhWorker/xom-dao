import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  pageChars,
  parseRules,
  RULES_MAX_LIST_ITEMS,
  RULES_MAX_PAGE_CHARS,
  RULES_MAX_PAGES,
  RULES_MAX_TABLE,
  RULES_MAX_TITLE_CHARS,
} from './rules.js';

let pictures = 0;
/** A picture line no other page has. */
const picture = () => `![Hình](hub/rules/hinh-${pictures++}.webp)`;

describe('parseRules', () => {
  it('makes the text under # a first page and each ## a page', () => {
    const { pages, problems } = parseRules(
      `# Luật Demo\n\n${picture()}\n\nMở đầu.\n\n## Một\n\n${picture()}\n\nChữ **đậm**.\n\n## Hai\n\n${picture()}\n\n- a\n- b\n`,
    );
    expect(problems).toEqual([]);
    expect(pages.map((p) => p.title)).toEqual(['Luật Demo', 'Một', 'Hai']);
    expect(pages[1]?.blocks).toEqual([{ kind: 'text', text: 'Chữ **đậm**.' }]);
    expect(pages[2]?.blocks).toEqual([{ kind: 'list', items: ['a', 'b'] }]);
  });

  it('has no intro page when nothing sits between # and the first ##', () => {
    const { pages } = parseRules('# Luật Demo\n\n## Một\n\nA.\n');
    expect(pages.map((p) => p.title)).toEqual(['Một']);
  });

  it('makes a file without ## one page, under the same limits', () => {
    const { pages, problems } = parseRules(`# Luật Demo\n\n${'chữ '.repeat(500)}\n`);
    expect(pages).toHaveLength(1);
    expect(problems).toEqual([
      expect.stringContaining('"Luật Demo" has 1999 characters'),
      expect.stringContaining('"Luật Demo" has no picture'),
    ]);
  });

  it('joins wrapped lines into one paragraph or list item', () => {
    const { pages } = parseRules('## Một\n\nDòng một\ndòng hai.\n\n- mục\n  tiếp\n- hai\n');
    expect(pages[0]?.blocks).toEqual([
      { kind: 'text', text: 'Dòng một dòng hai.' },
      { kind: 'list', items: ['mục tiếp', 'hai'] },
    ]);
  });

  it('reads a table and an image', () => {
    const { pages } = parseRules(
      '## Một\n\n![Bàn cờ](hub/rules/ban.webp)\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |\n',
    );
    expect(pages[0]?.image).toEqual({ alt: 'Bàn cờ', path: 'hub/rules/ban.webp' });
    expect(pages[0]?.blocks).toEqual([
      {
        kind: 'table',
        head: ['A', 'B'],
        rows: [
          ['1', '2'],
          ['3', '4'],
        ],
      },
    ]);
  });

  it('counts text without markdown marks', () => {
    const { pages } = parseRules('## Một\n\n**ab** `cd` *e*\n');
    expect(pageChars(pages[0]?.blocks ?? [])).toBe('ab cd e'.length);
  });

  it('takes a page that is exactly as full as it may be', () => {
    const title = 'ộ'.repeat(RULES_MAX_TITLE_CHARS);
    const page = (body: string) => `## ${title}\n\n${picture()}\n\n${body}\n\n`;
    const row = `|${' a |'.repeat(RULES_MAX_TABLE.columns)}\n`;
    const { problems } = parseRules(
      page(`**${'ộ'.repeat(RULES_MAX_PAGE_CHARS)}**`) +
        page('- mục\n'.repeat(RULES_MAX_LIST_ITEMS)) +
        page(`${row}| --- | --- | --- |\n${row.repeat(RULES_MAX_TABLE.rows)}`),
    );
    expect(problems).toEqual([]);
  });

  it('refuses a page over a limit, naming it', () => {
    const problems = (title: string, body: string) =>
      parseRules(`## ${title}\n\n${picture()}\n\n${body}\n`).problems;
    expect(problems('Dài', 'a'.repeat(RULES_MAX_PAGE_CHARS + 1))).toEqual([
      `RULES.md "Dài" has ${RULES_MAX_PAGE_CHARS + 1} characters: at most ${RULES_MAX_PAGE_CHARS}`,
    ]);
    const title = 'a'.repeat(RULES_MAX_TITLE_CHARS + 1);
    expect(problems(title, 'Chữ.')).toEqual([
      `RULES.md "${title}" has ${RULES_MAX_TITLE_CHARS + 1} characters in its title: at most ${RULES_MAX_TITLE_CHARS}`,
    ]);
    expect(problems('Mục', '- a\n'.repeat(RULES_MAX_LIST_ITEMS + 1))).toEqual([
      `RULES.md "Mục" has ${RULES_MAX_LIST_ITEMS + 1} items in a list: at most ${RULES_MAX_LIST_ITEMS}`,
    ]);
    const cells = `|${' a |'.repeat(RULES_MAX_TABLE.columns + 1)}\n`;
    expect(problems('Bảng', cells.repeat(RULES_MAX_TABLE.rows + 2))).toEqual([
      `RULES.md "Bảng" has ${RULES_MAX_TABLE.rows + 1} rows in a table: at most ${RULES_MAX_TABLE.rows}`,
      `RULES.md "Bảng" has ${RULES_MAX_TABLE.columns + 1} columns in a table: at most ${RULES_MAX_TABLE.columns}`,
    ]);
  });

  it('refuses too many pages', () => {
    const many = parseRules(
      Array.from({ length: RULES_MAX_PAGES + 1 }, (_, i) => `## Trang ${i}\n\n${picture()}\n`).join(
        '\n',
      ),
    );
    expect(many.problems).toEqual([
      `RULES.md has ${RULES_MAX_PAGES + 1} pages: at most ${RULES_MAX_PAGES}`,
    ]);
  });

  it('refuses a page with no picture, two, or the picture of another page', () => {
    expect(parseRules('## Trơn\n\nChữ.\n').problems).toEqual([
      'RULES.md "Trơn" has no picture: add ![alt](hub/rules/<name>.webp)',
    ]);
    const same = '![a](hub/rules/a.webp)';
    expect(parseRules(`## Một\n\n${same}\n\n## Hai\n\n${same}\n`).problems).toEqual([
      'RULES.md "Hai" has the same picture as "Một"',
    ]);
    const twice = parseRules('## Một\n\n![a](hub/rules/a.webp)\n\n![b](hub/rules/b.webp)\n');
    expect(twice.problems).toEqual(['RULES.md "Một" has more than one image']);
  });
});

describe("the Games' RULES.md", () => {
  const games = join(import.meta.dirname, '../../../games');
  const ids = readdirSync(games).filter((id) => existsSync(join(games, id, 'RULES.md')));

  it('includes Tiến Lên and Đặt Bom', () => {
    expect(ids).toEqual(expect.arrayContaining(['tien-len', 'dat-bom']));
  });

  it.each(ids)('%s fits the pager', (id) => {
    const { pages, problems } = parseRules(readFileSync(join(games, id, 'RULES.md'), 'utf8'));
    expect(problems).toEqual([]);
    expect(pages.length).toBeGreaterThan(1);
  });
});
