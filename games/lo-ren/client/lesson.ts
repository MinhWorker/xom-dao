/**
 * The lesson of the first order: which note stands beside what, from where the run is. `tipOf` only reads;
 * `main.ts` shows its answer with the Bridge's spotlight and stops the run's clock where `still` says so.
 */
import type { LightStep } from '@xomdao/bridge';
import { priceOf, quenchAt } from '../server/game/craft.js';
import type { Job, Mix, State } from '../server/game/model.js';
import { canForge, costOf, stockOf } from '../server/game/rules.js';
import { meltAim, meltBand, UNDER } from '../server/game/steps.js';
import type { Page } from './pages.js';

/** What the Hub's other tutorials keep too: that this one has been seen. */
export const SEEN = 'xomdao:guide:lo-ren';

export interface Scene {
  phase: 'home' | 'work' | 'made' | 'fight' | 'result';
  page: Page | null;
  state: State;
  mix: Mix;
  /** The hold button, Space or the canvas is pressed. */
  held: boolean;
  /** Steps to read that have been read. */
  read: ReadonlySet<string>;
  /** Hundredths of the arm behind the last blow; -1 before the first. */
  blow: number;
}

export interface Tip extends Omit<LightStep, 'at' | 'onNext'> {
  /** A selector, or a part of the bench only the canvas knows. */
  at?: string | readonly string[];
  /** The run's clock stands until the note is read, or until the press or release it asks for. */
  still?: true;
}

export const GAUGE = 'gauge';
export const METAL = 'metal';

const FIRST = 'sat';
const SECOND = 'than';

/** Says one thing after another, each until it has been read. */
const unread = (read: ReadonlySet<string>, tips: readonly Tip[]) =>
  tips.find((tip) => !read.has(tip.id)) ?? null;

function bench({ state, mix, read }: Scene): Tip | null {
  const irons = mix.metals.filter((id) => id === FIRST).length;
  const put = (id: string, text: string): Tip => ({
    id: `put-${id}-${mix.metals.length}`,
    text,
    at: `[data-ware="${id}"] .put`,
  });
  if (irons < 2) return put(FIRST, irons ? 'Thêm một sắt nữa.' : 'Chạm vào sắt để bỏ vào nồi.');
  if (mix.metals.length < 3) {
    if (stockOf(state, SECOND) > 0)
      return put(SECOND, 'Giờ thêm một than hoa. Sắt gặp than thành thép.');
    if (state.coins >= priceOf(SECOND))
      return {
        id: 'buy',
        text: 'Hết than hoa rồi. Mua một cục.',
        at: `[data-ware="${SECOND}"] .buy`,
      };
    return put(FIRST, 'Thêm một sắt nữa cho đủ ba.');
  }
  const more = unread(read, [
    {
      id: 'stats',
      text: 'Sắc để chém đau, Bền để khỏi gãy, Nặng để xuyên giáp. Dòng chữ màu cho biết có dễ thắng không.',
      at: ['.stats', '.verdict'],
      next: 'Tiếp',
    },
  ]);
  if (more) return more;
  return canForge(state, mix)
    ? { id: 'forge', text: 'Đủ đồ rồi, nhóm lò thôi!', at: '[data-go="forge"]' }
    : null;
}

const least = (cells: readonly number[]) => Math.min(...cells);

function work({ state, held, read, blow }: Scene, job: Job): Tip | null {
  if (job.rest > 0) return null;
  const say = (id: string, text: string): Tip => ({
    id,
    text,
    at: GAUGE,
    side: 'below',
    open: true,
    hand: false,
  });
  switch (job.step) {
    case 'melt': {
      if (!read.has('melt'))
        return {
          id: 'melt',
          text: 'Nấu: giữ nút Thổi bễ cho lửa nóng lên, thả ra cho nguội. Giữ mũi tên trong khung sáng tới khi vạch vàng đầy.',
          at: [GAUGE, '#hold'],
          next: 'Làm thử',
          still: true,
        };
      const off = job.heat - meltAim(job);
      const band = meltBand(state.tools.be ?? 0);
      if (off > band) return say('melt-hot', 'Nóng quá, thả ra!');
      if (off < -band) return say('melt-cold', 'Giữ nút Thổi bễ.');
      return say('melt-good', 'Đúng rồi, giữ mũi tên trong khung.');
    }
    case 'shape': {
      if (!read.has('shape'))
        return {
          id: 'shape',
          text: 'Rèn: đè lên phôi để lấy đà rồi thả ra là nện. Nện cho phôi bè ra khớp nét đứt.',
          at: METAL,
          next: 'Làm thử',
          still: true,
        };
      if (job.on)
        return job.heat > 0.9
          ? say('coals-out', 'Đủ nóng rồi, thả ra!')
          : say('coals', 'Giữ cho phôi đỏ rực lên.');
      if (job.heat < 0.6) return say('shape-cold', 'Phôi nguội rồi. Giữ nút Nung lại.');
      if (least(job.cells) > 0.86)
        return say('shape-near', 'Gần khớp rồi. Nện nốt chỗ thiếu, hoặc bấm Xong.');
      if (blow >= 0 && blow < 45) return say('shape-weak', 'Đè lâu hơn một chút, búa mới nặng.');
      return say('shape-go', blow < 0 ? 'Đè lên phôi rồi thả ra.' : 'Nện tiếp chỗ còn hẹp.');
    }
    case 'quench': {
      if (!read.has('quench'))
        return {
          id: 'quench',
          text: 'Tôi: đợi phôi nguội xuống tới khung sáng rồi mới nhúng vào nước.',
          at: GAUGE,
          next: 'Đợi xem',
          still: true,
        };
      if (!job.on) {
        if (job.heat > quenchAt(job.mix.metals)) return say('quench-wait', 'Khoan đã...');
        return held
          ? null
          : {
              id: 'quench-dip',
              text: 'Đúng lúc! Giữ nút để nhúng.',
              at: ['#hold', GAUGE],
              still: true,
            };
      }
      if (job.flow < UNDER)
        return say('quench-under', 'Giữ nguyên, đợi mũi tên tới khung sáng tiếp theo...');
      return held ? { ...say('quench-lift', 'Thả ra!'), still: true } : null;
    }
    case 'edge': {
      if (!read.has('edge'))
        return {
          id: 'edge',
          text: 'Mài: đặt tay lên lưỡi rồi kéo qua kéo lại cho sáng đều. Ở mãi một chỗ là cháy.',
          at: METAL,
          next: 'Làm thử',
          still: true,
        };
      if (Math.max(...job.warm) > 0.55)
        return say('edge-hot', 'Chỗ này nóng rồi, kéo đi chỗ khác!');
      if (least(job.cells) > 0.75) return say('edge-near', 'Sắp xong rồi, mài nốt chỗ còn tối.');
      return say('edge-go', 'Kéo dọc lưỡi, qua rồi lại.');
    }
  }
}

export function tipOf(scene: Scene): Tip | null {
  const { phase, page, state, read } = scene;
  if (phase === 'work') return state.job ? work(scene, state.job) : null;
  if (phase === 'made')
    return {
      id: 'give',
      text: 'Xong rồi! Làm càng khéo thì vũ khí càng mạnh. Trao cho khách đi.',
      at: '[data-go="fight"]',
    };
  if (phase === 'result') {
    const won = state.fight?.won === true;
    return (
      unread(read, [
        won
          ? {
              id: 'won',
              text: 'Thắng rồi! Có xu để mua vật liệu, có vảy tím để nâng lò. Càng nhiều ấn đỏ càng nhiều vảy.',
              at: ['.earned', '.card .gains'],
              next: 'Tiếp',
            }
          : { id: 'lost', text: 'Thua thì rèn cây khác, không mất ải.', at: '.why', next: 'Tiếp' },
      ]) ?? { id: 'onward', text: 'Về lò thôi.', at: '[data-go="home"]' }
    );
  }
  if (phase !== 'home') return null;
  if (state.made > 0 && read.has('onward')) {
    if (read.has('tool')) return null;
    if (page === 'tools')
      return {
        id: 'tool',
        text: 'Nâng búa tạ trước đi, rèn sẽ nhanh hơn.',
        at: '[data-tool="bua"]',
      };
    return costOf(state, 'bua') !== null && (costOf(state, 'bua') as number) <= state.scales
      ? { id: 'tools', text: 'Đủ vảy rồi, vào Nâng lò xem.', at: '[data-page="tools"]' }
      : null;
  }
  if (page === 'bench') return bench(scene);
  if (page) return null;
  return (
    unread(read, [
      {
        id: 'foe',
        text: 'Khách đặt dao để đi đánh con này. Thẻ xanh là thứ nó sợ, thẻ đỏ là cái khó.',
        at: '.foe',
        next: 'Tiếp',
      },
      {
        id: 'wish',
        text: 'Khách còn dặn thêm. Làm đúng ý thì được thêm tiền.',
        at: '.wish',
        next: 'Tiếp',
      },
    ]) ?? { id: 'order', text: 'Bắt tay vào rèn nào!', at: '[data-go="bench"]' }
  );
}

/** Whether the lesson has nothing more to say: back in the shop, with a tool bought or none to buy. */
export const isDone = (scene: Scene): boolean =>
  scene.phase === 'home' && scene.read.has('onward') && tipOf(scene) === null;
