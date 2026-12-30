/** The notebook: every recipe with what is known of it, the latest brews, and what is on the shelf. */
import { RAWS, RECIPES, type Recipe } from '../server/game/content.js';
import { HINT_COST, LEAST, POINTS, type State } from '../server/game/model.js';
import {
  hasItem,
  hintsOf,
  isNear,
  nameOf,
  pointsOf,
  recipeOf,
  total,
} from '../server/game/rules.js';
import { icon } from './art.js';
import { el, pic } from './dom.js';
import { LORE } from './lore.js';
import { flame, glyph, jug } from './scene.js';
import { BASE_NAMES, FIRE_NAMES, short, timeName } from './words.js';

export interface BookActions {
  close(): void;
  hint(id: string): void;
  /** Another recipe was picked, or another page. */
  turn(): void;
}

const chip = (picture: string | null, name: string, className = '') =>
  el(
    'li',
    { class: `chip ${picture ? '' : 'blank'} ${className}` },
    picture ? pic(picture) : el('i', { class: 'pic ask' }, '?'),
    el('span', {}, name),
  );

/** What the player knows of how a recipe is made: all of it once found, else as far as the hints go. */
function method(recipe: Recipe, shown: number) {
  const { base, fire, time, items } = recipe;
  const list = el('ul', { class: 'chips' });
  const any = items.length === 0;
  if (any) list.append(chip(null, 'Vị nào cũng được'));
  items.forEach((id, i) => {
    const known = shown > i + 2;
    list.append(chip(known ? icon(id) : null, known ? nameOf(id) : 'Một vị'));
  });
  list.append(
    shown > 0 ? chip(jug(base), BASE_NAMES[base], 'how') : chip(null, 'Nấu bằng gì?', 'how'),
    shown > 1
      ? chip(flame(fire), `${FIRE_NAMES[fire]}, ${timeName(fire, time).toLowerCase()}`, 'how')
      : chip(null, 'Lửa nào, bao lâu?', 'how'),
  );
  return list;
}

export class Book {
  private page: 'recipes' | 'tried' | 'shelf' = 'recipes';
  private picked = '';

  constructor(
    private readonly root: HTMLElement,
    private readonly actions: BookActions,
  ) {}

  get open() {
    return !this.root.hidden;
  }

  show(state: State, picked?: string) {
    if (picked) {
      this.picked = picked;
      this.page = 'recipes';
    }
    this.root.hidden = false;
    this.draw(state);
    this.root.querySelector('.entry[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  hide() {
    this.root.hidden = true;
  }

  draw(state: State) {
    if (!this.open) return;
    const scroll = this.root.querySelector('.entries')?.scrollTop ?? 0;
    const tab = (page: 'recipes' | 'tried' | 'shelf', name: string) => {
      const button = el(
        'button',
        {
          class: 'leaf-tab',
          onclick: () => {
            this.page = page;
            this.actions.turn();
            this.draw(state);
          },
        },
        name,
      );
      button.setAttribute('aria-pressed', String(this.page === page));
      return button;
    };
    this.root.replaceChildren(
      el(
        'header',
        {},
        el('button', {
          class: 'close',
          label: 'Đóng sổ',
          html: glyph('close'),
          onclick: this.actions.close,
        }),
        tab('recipes', 'Sổ thuốc'),
        tab('tried', 'Đã thử'),
        tab('shelf', 'Vị thuốc'),
        el('p', { class: 'sum' }, el('b', {}, `${total(state)}`), ' điểm'),
      ),
      this.page === 'recipes'
        ? this.recipes(state)
        : this.page === 'tried'
          ? this.tried(state)
          : this.shelf(state),
    );
    const entries = this.root.querySelector('.entries');
    if (entries) entries.scrollTop = scroll;
  }

  private recipes(state: State) {
    const shown = (r: Recipe) => state.found.includes(r.id) || isNear(state, r);
    const now = recipeOf(this.picked);
    if (!now || !shown(now))
      this.picked = (RECIPES.find((r) => isNear(state, r)) ?? RECIPES[0])?.id ?? '';
    const grid = el('div', { class: 'entries' });
    for (const recipe of RECIPES) {
      const found = state.found.includes(recipe.id);
      const near = !found && isNear(state, recipe);
      const entry = el('button', {
        class: `entry ${found ? 'found' : near ? 'near' : 'far'}`,
        label: found ? recipe.name : near ? 'Bài chưa tìm ra' : 'Bài chưa đủ vị',
        html: found || near ? icon(recipe.id) : '',
        disabled: !found && !near,
        data: { recipe: recipe.id },
        onclick: () => {
          this.picked = recipe.id;
          this.actions.turn();
          this.draw(state);
        },
      });
      entry.setAttribute('aria-pressed', String(this.picked === recipe.id));
      grid.append(entry);
    }
    return el('div', { class: 'pages' }, grid, this.detail(state));
  }

  private detail(state: State) {
    const recipe = recipeOf(this.picked);
    if (!recipe) return el('article', {});
    const given = state.hints[recipe.id] ?? 0;
    if (state.found.includes(recipe.id))
      return el(
        'article',
        { class: 'found' },
        pic(icon(recipe.id), 'pic big'),
        el('h2', {}, recipe.name),
        el('p', { class: 'note' }, recipe.note),
        method(recipe, 9),
        el('p', { class: 'worth' }, `+${pointsOf(state, recipe.id)} điểm`),
      );
    const worth = pointsOf(state, recipe.id);
    const out = given >= hintsOf(recipe);
    const cost = Math.min(HINT_COST, worth - LEAST);
    return el(
      'article',
      { class: 'near' },
      pic(icon(recipe.id), 'pic big shade'),
      el('p', { class: 'clue' }, `“${recipe.clue}”`),
      method(recipe, given),
      out
        ? null
        : el(
            'button',
            { class: 'ask-hint', onclick: () => this.actions.hint(recipe.id) },
            cost > 0 ? `Gợi ý (−${cost} điểm)` : 'Gợi ý',
          ),
      el('p', { class: 'worth' }, `Tìm ra được ${worth}/${POINTS} điểm`),
    );
  }

  private shelf(state: State) {
    const list = el('ul', { class: 'lore' });
    for (const { id, name } of [...RAWS, ...RECIPES]) {
      const lore = LORE[id];
      if (!lore || !hasItem(state, id)) continue;
      list.append(
        el(
          'li',
          {},
          pic(icon(id)),
          el(
            'p',
            {},
            el('b', {}, name),
            el('i', { class: 'taste' }, lore.taste),
            el('span', {}, lore.text),
          ),
        ),
      );
    }
    return el('div', { class: 'pages' }, list);
  }

  private tried(state: State) {
    if (!state.tried.length)
      return el('div', { class: 'pages' }, el('p', { class: 'empty' }, 'Chưa nấu nồi nào.'));
    const list = el('ol', { class: 'tried' });
    for (const { pot, verdict } of state.tried) {
      const good = verdict.kind === 'new' || verdict.kind === 'known';
      const close = !good && verdict.kind !== 'none';
      list.append(
        el(
          'li',
          { class: good ? 'good' : close ? 'close-by' : '' },
          el(
            'span',
            { class: 'mix' },
            ...pot.items.map((id) => {
              const it = pic(icon(id));
              it.setAttribute('role', 'img');
              it.setAttribute('aria-label', nameOf(id));
              return it;
            }),
          ),
          el(
            'span',
            { class: 'way' },
            `${BASE_NAMES[pot.base]}, ${(FIRE_NAMES[pot.fire] ?? '').toLowerCase()}, ${timeName(pot.fire, pot.time).toLowerCase()}`,
          ),
          el('b', {}, short(verdict)),
        ),
      );
    }
    return el('div', { class: 'pages' }, list);
  }
}
