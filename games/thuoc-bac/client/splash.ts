/** `?splash`: the pot at work before the round window, which the Hub's art is made from (`scripts/splash.mjs`). */
import { icon } from './art.js';
import { el, pic } from './dom.js';
import { Hearth } from './hearth.js';
import { herbs, kettle, paddle, room, stove } from './scene.js';

/** What flies about the pot: place in px of 2560 × 1152, size and turn. */
const ABOUT: [id: string, x: number, y: number, size: number, turn: number][] = [
  ['sam', 1210, 330, 250, -18],
  ['tao-do', 1420, 190, 190, 14],
  ['linh-chi', 2130, 210, 270, 14],
  ['cuc', 1700, 110, 200, 0],
  ['gung', 1130, 640, 220, 10],
  ['que', 2330, 480, 230, -20],
  ['ky-tu', 1950, 330, 150, 20],
  ['cam-thao', 1330, 480, 150, -12],
  ['ruou-sam', 2250, 850, 290, 0],
  ['truong-sinh', 1180, 910, 260, 0],
  ['thap-toan', 2470, 900, 220, 0],
];

export function stage() {
  document.body.classList.add('splash');
  // The hidden kitchen has the same ids: the drawing below would take its paints from there.
  document.getElementById('room')?.replaceChildren();
  const page = el('div', { class: 'cooking' });
  Object.assign(page.style, {
    position: 'fixed',
    inset: '0',
    overflow: 'hidden',
    background: '#1f4a44',
  });
  const wall = el('div', { html: room() + herbs() });
  Object.assign(wall.style, {
    position: 'absolute',
    left: '560px',
    top: '-190px',
    width: '2300px',
    height: '1360px',
  });
  for (const it of wall.children) {
    it.setAttribute('overflow', 'visible');
    (it as HTMLElement).style.position = 'absolute';
  }
  const [flames, soup] = [el('canvas', { class: 'flames' }), el('canvas', { class: 'soup' })];
  const pot = el(
    'div',
    { class: 'pot' },
    pic(stove(), 'part'),
    flames,
    pic(kettle(), 'part'),
    soup,
    pic(paddle(), 'paddle'),
  );
  Object.assign(pot.style, {
    position: 'absolute',
    left: '1385px',
    top: '330px',
    width: '680px',
    height: '772px',
  });
  const hearth = new Hearth(flames, soup);
  hearth.resize(680 / 176);
  for (let i = 0; i < 180; i++)
    hearth.draw(1 / 60, { fire: 3, soup: 'rgb(201 116 42)', cooking: true });
  const kitchen = el('div', { class: 'stage', data: { fire: '3' } }, wall, pot);
  Object.assign(kitchen.style, { display: 'block', inset: '0' });
  for (const [id, x, y, size, turn] of ABOUT) {
    const it = pic(icon(id));
    Object.assign(it.style, {
      position: 'absolute',
      left: `${x - size / 2}px`,
      top: `${y - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      transform: `rotate(${turn}deg)`,
      filter: 'drop-shadow(0 10px 10px rgb(0 0 0 / 0.4))',
    });
    kitchen.append(it);
  }
  const dusk = el('div');
  Object.assign(dusk.style, {
    position: 'absolute',
    inset: '0',
    background:
      'linear-gradient(90deg, rgb(13 34 30 / 0.96) 0%, rgb(13 34 30 / 0.85) 24%, rgb(13 34 30 / 0) 52%), radial-gradient(circle at 68% 50%, transparent 45%, rgb(10 20 18 / 0.5))',
  });
  kitchen.append(dusk);
  page.append(kitchen);
  document.body.append(page);
  document.body.setAttribute('data-ready', '');
}
