import { createSoloApp, Sounds } from '@xomdao/solo/client';
import {
  CAMP,
  crewAt,
  crewPrice,
  HZ,
  type Input,
  type Kind,
  kinds,
  levels,
  MAX_CREW,
  PassGame,
  type State,
  stage,
  units,
} from '../server/game/PassGame.js';
import { camp, colors, paint, site } from './art.js';
import { icon, portrait, resource } from './icons.js';

const sounds = new Sounds({
  hire: new URL('../assets/clank.wav', import.meta.url).href,
  grow: new URL('../assets/clank.wav', import.meta.url).href,
  move: new URL('../assets/plate.wav', import.meta.url).href,
  fire: new URL('../assets/push.wav', import.meta.url).href,
  fight: new URL('../assets/gate.wav', import.meta.url).href,
  lost: new URL('../assets/back.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
});
const params = new URLSearchParams(location.search);
const hud = document.querySelector('footer')!;
const dialog = document.querySelector('dialog')!;
const inputs = new Map<string, Input>();
const span = (id: string) => `<b id="${id}"></b>`;
function button(id: string, input: Input, text: string, cls = 'seal') {
  inputs.set(id, input);
  return `<button id="${id}" class="${cls}">${text}</button>`;
}
function write(id: string, text: string | number) {
  const node = document.getElementById(id)!;
  if (node.textContent !== String(text)) node.textContent = String(text);
}
function disable(id: string, off: boolean) {
  const node = document.getElementById(id) as HTMLButtonElement;
  if (node.disabled !== off) node.disabled = off;
}
function available(s: State) {
  return kinds.filter((k) => s.mines.some((m) => m.kind === k));
}
function village(s: State) {
  const types = available(s);
  return `<div class="purse">${icon('pick')}Thợ rảnh ${span('free')}${types.map((k) => `<span>${resource(k)} ${units[k].material} ${span('bag' + k)}</span>`).join('')}</div>
 <button id="camp" class="building" style="left:${camp / 4.8}%" aria-expanded="false"><span>Doanh trại ${span('troops')}</span></button>
 <div id="recruit" hidden>${types
   .map((k, n) => {
     const u = units[k];
     return button(
       'hire' + k,
       { act: 'hire', index: k },
       `<i>${portrait(k)}</i><strong>${u.name} ×${span('n' + k)}</strong><small>${resource(k)}${u.cost} · Khắc ${u.prey}</small>`,
       'hire slot' + (types.length === 2 ? n * 2 : n),
     );
   })
   .join('')}</div>
 ${s.mines
   .map((m, i) => {
     const index = i as Kind;
     return `<div class="site" style="left:${site(s.mines.length, i) / 4.8}%;--tone:${colors[m.kind]}">
 ${button('mine' + i, { act: 'dig', index }, `<span>${units[m.kind].material} ${span('stock' + i)}　${icon('pick')}${span('crew' + i)}</span>`, 'building')}</div>`;
   })
   .join('')}
 <div class="scouts">${kinds
   .map((k) => {
     const n = levels[s.level]!.wave.filter((a) => a === k).length;
     return n ? `<span>${portrait(k, true)} ${units[k].prey} ×${n}</span>` : '';
   })
   .join('')}</div>
 ${button('grow', 'grow', `${icon('pick')}<b id="hand"></b><span id="price">${resource(0)}${span('cost')}</span>`)}`;
}
function layout(s: State) {
  inputs.clear();
  const l = levels[s.level]!;
  const bar = `<header>Ải ${s.level + 1}/${levels.length} · ${l.name} <em>${icon('heart', '#ff6455')}${span('wall')}</em></header><div class="clock">${span('clock')}</div>`;
  if (s.phase === 'mine' || s.phase === 'plan') {
    hud.innerHTML = bar + village(s);
    return;
  }
  if (s.phase === 'fight') {
    hud.innerHTML =
      bar +
      `<div class="battle"><strong>Ưu tiên bắn · ${span('remain')}</strong><div>${kinds.map((index) => button('focus' + index, { act: 'focus', index }, `<i>${portrait(index, true)}</i>${units[index].prey} ${span('count' + index)}`, 'target')).join('')}</div></div>
 ${button('fire', 'fire', icon('fire') + span('blast'))}
 <div class="squad">${kinds
   .filter((k) => s.army[k])
   .map((k) => `<span>${portrait(k)}×${s.army[k]}</span>`)
   .join('')}</div>`;
    return;
  }
  const win = s.phase !== 'lost';
  const last = s.level === levels.length - 1;
  hud.innerHTML =
    bar +
    `<div class="end"><strong>${win ? (last ? 'Đại thắng!' : 'Giữ vững cửa ải!') : s.wall ? 'Hết giờ truy quét' : 'Thành đã thất thủ'}</strong>
 <div>${s.sent - s.foes.length}/${l.wave.length} địch bị hạ　·　${s.points} điểm</div>
 ${button('go', win ? 'next' : 'retry', win ? (last ? 'Kết thúc' : 'Qua ải tiếp') : 'Thử lại')}</div>`;
}
function select(id = '') {
  const tent = document.getElementById('camp');
  if (!tent) return;
  const recruit = document.getElementById('recruit')!;
  recruit.hidden = id !== 'camp' || !recruit.hidden;
  tent.setAttribute('aria-expanded', String(!recruit.hidden));
}
/** What was left in each mine when last drawn: every unit less sends an icon up. */
let stocks: number[] = [];
function rise(s: State) {
  s.mines.forEach((m, i) => {
    const mined = (stocks[i] ?? m.stock) - m.stock;
    if (mined <= 0) return;
    const gain = document.createElement('i');
    gain.className = 'gain';
    gain.innerHTML = `${resource(m.kind)}+${mined}`;
    gain.style.left = `${30 + Math.random() * 40}%`;
    gain.onanimationend = () => gain.remove();
    document.getElementById('mine' + i)!.after(gain);
  });
  stocks = s.mines.map((m) => m.stock);
}
let key = '';
let previous = '';
function render(s: State) {
  const id = (s.phase === 'mine' ? 'plan' : s.phase) + s.level;
  if (id !== key) {
    layout(s);
    key = id;
    previous = '';
    stocks = [];
  }
  const hash = [s.left, ...s.crew.map((w) => w.at), s.focus, s.wall, ...s.army].join(',');
  if (hash === previous) return;
  paint(s, false, !previous);
  previous = hash;
  hud.dataset.phase = s.phase;
  const seconds = Math.ceil(s.left / HZ);
  write('wall', s.wall);
  write(
    'clock',
    s.phase === 'plan'
      ? 'Chuẩn bị'
      : s.phase === 'mine'
        ? 'Địch đến · ' + seconds + 's'
        : s.phase === 'fight'
          ? 'Thủ thành · ' + seconds + 's'
          : s.points + ' điểm',
  );
  if (s.phase === 'fight') {
    const wave = levels[s.level]!.wave.slice(s.sent).concat(s.foes.map((f) => f.kind));
    write('remain', wave.length + ' địch');
    write('blast', 'Hỏa công ×' + s.charges);
    disable('fire', !s.charges || !!s.flash || !s.foes.length);
    for (const k of kinds) {
      const num = wave.filter((f) => f === k).length;
      write('count' + k, '×' + num);
      disable('focus' + k, !num);
      document.getElementById('focus' + k)!.classList.toggle('active', k === s.focus && num > 0);
    }
  } else if (s.phase === 'plan' || s.phase === 'mine') {
    rise(s);
    const full = s.crew.length >= MAX_CREW;
    write('free', crewAt(s, CAMP) + '/' + s.crew.length);
    write('hand', full ? 'Đủ thợ' : 'Thêm thợ');
    write('cost', crewPrice(s));
    document.getElementById('price')!.hidden = full;
    disable('grow', full || s.bag[0] < crewPrice(s));
    write(
      'troops',
      s.army.reduce((a, b) => a + b, 0),
    );
    const canHire = available(s).some((k) => s.bag[k] >= units[k].cost);
    document.getElementById('camp')!.classList.toggle('ready', canHire);
    s.mines.forEach((m, i) => {
      write('stock' + i, m.stock);
      write('crew' + i, m.stock ? crewAt(s, i) : 'Cạn');
      disable('mine' + i, !m.stock);
    });
    for (const k of available(s)) {
      write('n' + k, s.army[k]);
      write('bag' + k, s.bag[k]);
      disable('hire' + k, s.bag[k] < units[k].cost);
    }
  }
}
class Demo extends PassGame {
  override start() {
    const i = Number(params.get('level')) - 1;
    const s = stage(levels[i] ? i : 0);
    if (params.has('battle')) {
      s.phase = 'fight';
      s.army = [1, 1, 1];
      s.left = (levels[s.level]!.wave.length + 8) * HZ;
      for (let j = 0; j < 122; j++) this.step(s, [], () => {});
    }
    return s;
  }
}
const app = createSoloApp({
  game: params.has('demo') ? new Demo() : new PassGame(),
  demoOptions: undefined,
  onRun(s) {
    key = '';
    dialog.close();
    render(s);
  },
  onEvent(cue) {
    sounds.play(cue);
  },
  onFrame(s) {
    if (s) render(s);
  },
  onPause(paused) {
    if (paused) dialog.showModal();
    else dialog.close();
  },
  onOver() {
    app.finish();
  },
  onSettings(settings) {
    sounds.apply(settings);
  },
  onHidden(hidden) {
    sounds.setHidden(hidden);
  },
});
dialog.oncancel = (e) => e.preventDefault();
dialog.querySelector('button')!.onclick = () => app.pause(false);
document.querySelector('main')!.onclick = (e) => {
  const id = (e.target as HTMLElement).closest('button')?.id ?? '';
  if (!id || id === 'camp') select(id);
  const input = inputs.get(id);
  if (input) app.act(input);
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') select();
});
if (params.has('splash')) {
  document.body.className = 'splash';
  document.querySelector('canvas')!.height = 160;
  paint(stage(), true);
  document.body.dataset.ready = '1';
} else app.start();
