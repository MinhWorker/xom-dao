/** A Game shows at most this many rules pages. */
export const RULES_MAX_PAGES = 10;
/** The most text one rules page holds, markdown marks not counted. */
export const RULES_MAX_PAGE_CHARS = 260;
export const RULES_MAX_TITLE_CHARS = 24;
export const RULES_MAX_LIST_ITEMS = 5;
/** Rows without the head. */
export const RULES_MAX_TABLE = { rows: 5, columns: 3 } as const;
/** The page's picture: 16:9, at least this big and at most this heavy. */
export const RULES_IMAGE = { width: 1280, height: 720, bytes: 200 * 1024 } as const;

export type RulesBlock =
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] };

/** One page of a Game's rules, as the Hub draws it; `text` keeps `**bold**`, `*italic*` and `` `code` ``. */
export interface RulesPage {
  title: string;
  /** Written by `buildHubAssets` once the file `hub/rules/<name>.webp` is checked. */
  image: { url: string; alt: string };
  blocks: RulesBlock[];
}

/** A page before its image file is looked at: `image` is the markdown's path. */
export interface RulesDraft {
  title: string;
  image?: { path: string; alt: string };
  blocks: RulesBlock[];
}

export interface ParsedRules {
  pages: RulesDraft[];
  problems: string[];
}

const FALLBACK_TITLE = 'Luật chơi';
const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)]*)\)\s*$/;
const SEPARATOR_CELL = /^:?-{3,}:?$/;

/** The characters a player reads on a page: all text, no markdown marks, no title. */
export function pageChars(blocks: RulesBlock[]): number {
  const texts = blocks.flatMap((block) => {
    if (block.kind === 'text') return [block.text];
    if (block.kind === 'list') return block.items;
    return [...block.head, ...block.rows.flat()];
  });
  return texts.reduce((sum, text) => sum + [...plain(text)].length, 0);
}

function plain(text: string) {
  return text.normalize('NFC').replace(/[*`]/g, '');
}

/**
 * Splits a Game's `RULES.md` into pages: each `##` section is one page named by its heading, and
 * the text between `#` and the first `##` is a page named by the `#` heading. Problems name each
 * page over a limit above, and each page without exactly one picture of its own.
 */
export function parseRules(markdown: string): ParsedRules {
  const problems: string[] = [];
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  let title = FALLBACK_TITLE;
  const sections: { title: string | null; lines: string[] }[] = [{ title: null, lines: [] }];
  for (const line of lines) {
    const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    const level = heading?.[1]?.length ?? 0;
    const text = heading?.[2] ?? '';
    if (level === 1 && sections.length === 1 && sections[0]?.lines.every((l) => !l.trim())) {
      title = text || FALLBACK_TITLE;
      continue;
    }
    if (level === 2) {
      sections.push({ title: text, lines: [] });
    } else {
      if (level > 2) problems.push(`RULES.md: "${line.trim()}": only # and ## headings are used`);
      sections[sections.length - 1]?.lines.push(line);
    }
  }

  const drafts = sections.map((section) => ({
    title: section.title ?? title,
    ...readBlocks(section.lines, section.title ?? title, problems),
  }));
  const [intro, ...rest] = drafts;
  const pages =
    rest.length === 0 || !intro || intro.blocks.length > 0 || intro.image ? drafts : rest;

  if (pages.length > RULES_MAX_PAGES) {
    problems.push(`RULES.md has ${pages.length} pages: at most ${RULES_MAX_PAGES}`);
  }
  const pictured = new Map<string, string>();
  for (const page of pages) {
    problems.push(...pageProblems(page).map((problem) => `RULES.md "${page.title}" ${problem}`));
    if (!page.image) continue;
    const other = pictured.get(page.image.path);
    if (other === undefined) pictured.set(page.image.path, page.title);
    else problems.push(`RULES.md "${page.title}" has the same picture as "${other}"`);
  }
  return {
    pages: pages.map(({ title: t, image, blocks }) => ({ title: t, image, blocks })),
    problems,
  };
}

/** What is over the limits or missing on one page, to be read after its title. */
function pageProblems({ title, image, blocks }: RulesDraft): string[] {
  const problems: string[] = [];
  const most = (count: number, limit: number, what: string) => {
    if (count > limit) problems.push(`has ${count} ${what}: at most ${limit}`);
  };
  most([...plain(title)].length, RULES_MAX_TITLE_CHARS, 'characters in its title');
  most(pageChars(blocks), RULES_MAX_PAGE_CHARS, 'characters');
  for (const block of blocks) {
    if (block.kind === 'list') most(block.items.length, RULES_MAX_LIST_ITEMS, 'items in a list');
    if (block.kind === 'table') {
      most(block.rows.length, RULES_MAX_TABLE.rows, 'rows in a table');
      const columns = Math.max(...[block.head, ...block.rows].map((row) => row.length));
      most(columns, RULES_MAX_TABLE.columns, 'columns in a table');
    }
  }
  if (!image) problems.push('has no picture: add ![alt](hub/rules/<name>.webp)');
  return problems;
}

function readBlocks(lines: string[], page: string, problems: string[]) {
  const blocks: RulesBlock[] = [];
  let image: RulesDraft['image'];
  let current: RulesBlock | null = null;
  const flush = () => {
    if (current) blocks.push(current);
    current = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    const picture = IMAGE_LINE.exec(line.trim());
    if (picture) {
      flush();
      if (image) problems.push(`RULES.md "${page}" has more than one image`);
      image = { alt: picture[1] ?? '', path: picture[2] ?? '' };
      continue;
    }
    if (line.trimStart().startsWith('|')) {
      const cells = splitRow(line);
      if (current?.kind !== 'table') {
        flush();
        current = { kind: 'table', head: cells, rows: [] };
      } else if (!cells.every((cell) => SEPARATOR_CELL.test(cell))) {
        current.rows.push(cells);
      }
      continue;
    }
    const item = /^[-*]\s+(.*)$/.exec(line);
    if (item) {
      if (current?.kind !== 'list') {
        flush();
        current = { kind: 'list', items: [] };
      }
      current.items.push(item[1] ?? '');
      continue;
    }
    const text = line.trim();
    if (current?.kind === 'list' && /^\s/.test(line)) {
      const last = current.items.length - 1;
      current.items[last] = `${current.items[last]} ${text}`;
    } else if (current?.kind === 'text') {
      current.text = `${current.text} ${text}`;
    } else {
      flush();
      current = { kind: 'text', text };
    }
  }
  flush();
  return { image, blocks };
}

function splitRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}
