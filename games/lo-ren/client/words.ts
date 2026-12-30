import { type Beast, KIND, type Wish } from '../server/game/content.js';
import { alloyOf, nameOf } from '../server/game/craft.js';
import type { Element, Fault, Kind, Mix, Step } from '../server/game/model.js';
import { mainOf } from './steel.js';

export const STEP_NAMES: Record<Step, string> = {
  melt: 'Nấu',
  shape: 'Rèn',
  quench: 'Tôi',
  edge: 'Mài',
};

export const ELEMENT_NAMES: Record<Element, string> = {
  lua: 'Lửa',
  bang: 'Băng',
  set: 'Sét',
  doc: 'Độc',
  thieng: 'Thiêng',
};

/** A name in the middle of a sentence. */
export const mid = (name: string): string =>
  name.slice(1) === name.slice(1).toLowerCase()
    ? name.charAt(0).toLowerCase() + name.slice(1)
    : name;

const MARKS: readonly [number, string][] = [
  [0.95, 'Tuyệt hảo'],
  [0.85, 'Khéo tay'],
  [0.7, 'Khá'],
  [0.5, 'Tạm được'],
  [0, 'Vụng quá'],
];
export const markWord = (mark: number): string => MARKS.find(([from]) => mark >= from)?.[1] ?? '';

export const FAULTS: Record<Fault, string> = {
  snap: 'Vũ khí gãy giữa trận. Cần Bền hơn.',
  soak: 'Giáp quái quá dày. Cần Nặng hơn, hoặc thêm Hệ.',
  miss: 'Vũ khí nặng nên đánh trượt nhiều. Cần nhẹ hơn.',
  ghost: 'Chém ma không ăn thua. Cần bạc hoặc Hệ Thiêng.',
  blunt: 'Đánh chưa đủ đau. Cần Sắc hơn, hoặc Hệ mà quái sợ.',
};

/** What to look out for in a beast. */
export function traitsOf(beast: Beast): { text: string; tone: 'bad' | 'good' | 'plain' }[] {
  const all: { text: string; tone: 'bad' | 'good' | 'plain' }[] = [];
  if (beast.weak) all.push({ text: `Sợ ${ELEMENT_NAMES[beast.weak]}`, tone: 'good' });
  if (beast.hide > 0) all.push({ text: `Giáp ${beast.hide}`, tone: 'bad' });
  if (beast.quick > 0)
    all.push({ text: ['', 'Hơi nhanh', 'Nhanh', 'Rất nhanh'][beast.quick] as string, tone: 'bad' });
  if (beast.ghost) all.push({ text: 'Hồn ma', tone: 'bad' });
  if (beast.acid) all.push({ text: 'Ăn mòn', tone: 'bad' });
  if (beast.resists) all.push({ text: `Nhờn ${ELEMENT_NAMES[beast.resists]}`, tone: 'plain' });
  return all;
}

/** What the customer wants, as they say it. */
export function wishSays(wish: Wish): string {
  switch (wish.is) {
    case 'light':
      return 'nhẹ tay thôi nhé';
    case 'heavy':
      return 'phải nặng, vung mới sướng';
    case 'sharp':
      return 'phải thật bén';
    case 'tough':
      return 'phải thật bền';
    case 'element':
      return `phải có ${ELEMENT_NAMES[wish.element]} trong đó`;
    case 'metal':
      return `nhớ pha ${mid(nameOf(wish.id))} vào`;
    case 'alloy':
      return `phải là ${mid(alloyOf(wish.id)?.name ?? '')} mới chịu`;
  }
}

/** The wish as it stands on the order. */
export function wishText(wish: Wish): string {
  switch (wish.is) {
    case 'light':
      return `Nặng tối đa ${wish.n}`;
    case 'heavy':
      return `Nặng từ ${wish.n}`;
    case 'sharp':
      return `Sắc từ ${wish.n}`;
    case 'tough':
      return `Bền từ ${wish.n}`;
    case 'element':
      return `Hệ ${ELEMENT_NAMES[wish.element]}`;
    case 'metal':
      return `Có ${mid(nameOf(wish.id))}`;
    case 'alloy':
      return `Bằng ${mid(alloyOf(wish.id)?.name ?? '')}`;
  }
}

export const weaponName = (kind: Kind, mix: Mix, element: Element | null): string => {
  const id = mainOf(mix.metals);
  const metal = alloyOf(id)?.name ?? nameOf(id);
  return `${KIND[kind].name} ${mid(metal)}${element ? ` ${ELEMENT_NAMES[element]}` : ''}`;
};

export const CHANCES = ['Khó thắng', 'Phải thật khéo', 'Vừa sức', 'Chắc thắng'] as const;
