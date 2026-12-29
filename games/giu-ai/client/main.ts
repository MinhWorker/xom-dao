import { createSoloApp, Sounds } from '@xomdao/solo/client';
import {
  HZ,
  type Input,
  type Kind,
  kinds,
  levels,
  PassGame,
  type State,
  stage,
  units,
} from '../server/game/PassGame.js';
import { colors, paint } from './art.js';

const sounds = new Sounds({
  hire: new URL('../assets/clank.wav', import.meta.url).href,
  move: new URL('../assets/plate.wav', import.meta.url).href,
  fire: new URL('../assets/push.wav', import.meta.url).href,
  fight: new URL('../assets/gate.wav', import.meta.url).href,
  lost: new URL('../assets/back.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
});
const params = new URLSearchParams(location.search);
const footer = document.querySelector('footer')!;
const dialog = document.querySelector('dialog')!;
const header = document.querySelector('header')!;
const aside = document.querySelector('aside')!;
const inputs = new Map<string, Input>();
function button(id: string, input: Input, text: string) {
  inputs.set(id, input);
  return `<button id="${id}">${text}</button>`;
}
function span(id: string) {
  return `<b id="${id}"></b>`;
}
function write(id: string, text: string | number) {
  const node = document.getElementById(id)!;
  if (node.textContent !== String(text)) node.textContent = String(text);
}
function disable(id: string, off: boolean) {
  const node = document.getElementById(id) as HTMLButtonElement;
  if (node.disabled !== off) node.disabled = off;
}
function available(s: State, k: Kind) {
  return s.mines.some((m) => m.kind === k);
}
function layout(s: State) {
  inputs.clear();
  aside.hidden = s.phase !== 'plan' && s.phase !== 'mine';
  const l = levels[s.level]!;
  header.innerHTML = `<strong>Ải ${s.level + 1}/${levels.length}　${l.name}</strong> ${span('clock')} <em>♥ ${span('wall')}</em>`;
  aside.innerHTML = kinds
    .map((k) => {
      const n = l.wave.filter((a) => a === k).length;
      return n ? `<span>${units[k].prey} ×${n}</span>` : '';
    })
    .join('');
  if (s.phase === 'won' || s.phase === 'lost' || s.phase === 'done') {
    const win = s.phase !== 'lost';
    const last = s.level === levels.length - 1;
    footer.innerHTML = `<div class="end"><strong>${win ? (last ? 'Đại thắng!' : 'Giữ vững cửa ải!') : s.wall ? 'Hết giờ truy quét' : 'Thành đã thất thủ'}</strong>
 <div>${s.sent - s.foes.length}/${l.wave.length} địch bị hạ　·　${s.points} điểm</div>
 ${button('go', win ? 'next' : 'retry', win ? (last ? 'Kết thúc' : 'Qua ải tiếp') : 'Thử lại')}</div>`;
    return;
  }
  if (s.phase === 'fight') {
    footer.innerHTML = `<div class="line"><strong>Ưu tiên bắn</strong>${span('remain')}${button('fire', 'fire', span('blast'))}</div>
 <div class="row">${kinds.map((index) => button('focus' + index, { act: 'focus', index }, `${units[index].prey} ${span('count' + index)}`)).join('')}</div>
 <div class="row">${kinds
   .filter((k) => s.army[k])
   .map((k) => `<div style="color:${colors[k]}">${units[k].name} ×${s.army[k]}</div>`)
   .join('')}</div>`;
    return;
  }
  footer.innerHTML = `<div class="line"><strong>Thợ rảnh　${span('free')}</strong><span>${span('status')}</span>${s.phase === 'plan' ? button('start', 'start', 'Khai thác') : ''}</div>
 <div class="row">${s.mines
   .map((m, i) => {
     const index = i as Kind;
     return `<article style="--tone:${colors[m.kind]}">
 <div class="line"><strong>${units[m.kind].material} · ${span('stock' + i)}</strong><small>1/${m.seconds}s/thợ</small></div>
 <div class="track"><i id="p${i}"></i></div>
 <div class="line">${button('minus' + i, { act: 'remove', index }, '−')}<div>${span('crew' + i)}<small> Tối thiểu ${m.min}</small></div>${button('plus' + i, { act: 'add', index }, '+')}</div></article>`;
   })
   .join('')}</div>
 <div class="row">${kinds
   .filter((k) => available(s, k))
   .map((index) => {
     const u = units[index];
     return button(
       'hire' + index,
       { act: 'hire', index },
       `<strong style="color:${colors[index]}">${u.name} ×${span('n' + index)}</strong><small>Khắc ${u.prey}</small><div>${span('bag' + index)}/${u.cost} ${u.material}　＋</div>`,
     );
   })
   .join('')}</div>`;
}
let key = '';
let previous = '';
function render(s: State) {
  const id = s.phase + s.level;
  if (id !== key) {
    layout(s);
    key = id;
    previous = '';
  }
  const hash = [s.left, s.free, ...s.mines.map((m) => m.workers), s.focus, s.wall, ...s.army].join(
    ',',
  );
  if (hash === previous) return;
  previous = hash;
  paint(s);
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
    write('free', s.free + '/' + levels[s.level]!.workers);
    const ready = s.mines.some((m) => m.workers >= m.min);
    write(
      'status',
      s.phase === 'plan'
        ? ready
          ? s.left / HZ + 's'
          : 'Chưa phân đủ thợ'
        : s.left <= 100
          ? 'Sắp đóng trại!'
          : 'Tuyển quân',
    );
    if (s.phase === 'plan') disable('start', !ready);
    s.mines.forEach((m, i) => {
      write('stock' + i, m.stock);
      write('crew' + i, m.stock ? m.workers + ' thợ' : 'Cạn');
      disable('minus' + i, !m.workers);
      disable('plus' + i, !s.free || !m.stock);
      document.getElementById('p' + i)!.style.width = (m.progress * 100) / (m.seconds * HZ) + '%';
      document.getElementById('crew' + i)!.style.color = m.workers < m.min ? '#ff9471' : '';
    });
    for (const k of kinds)
      if (available(s, k)) {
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
footer.onclick = (e) => {
  const input = inputs.get((e.target as HTMLElement).closest('button')?.id ?? '');
  if (input) app.act(input);
};
if (params.has('splash')) {
  document.body.className = 'splash';
  paint(stage(), true);
  document.body.dataset.ready = '1';
} else app.start();
