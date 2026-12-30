/** Numbers the way they are written in Vietnamese. */

const digits = (x: number) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Three digits at most, before a unit. */
function short(x: number): string {
  const shown = x < 100 ? Math.floor(x * 10 + 1e-6) / 10 : Math.floor(x + 1e-6);
  return digits(shown).replace(/\.(\d)$/, ',$1');
}

const pick = (x: number, units: readonly (readonly [number, string])[]): string => {
  const [size, unit] = units.find(([least]) => x >= least) ?? units.at(-1) ?? [1, ''];
  return `${short(x / size)}${unit}`;
};

/** Money, given in thousands of đồng: 85 → "85k", 1_240 → "1,2tr", 3_400_000 → "3,4 tỷ". */
export const money = (k: number): string =>
  k < 1
    ? '0đ'
    : k < 1000
      ? `${Math.floor(k + 1e-6)}k`
      : pick(k, [
          [1e15, ' tỷ tỷ'],
          [1e12, ' triệu tỷ'],
          [1e9, ' nghìn tỷ'],
          [1e6, ' tỷ'],
          [1e3, 'tr'],
        ]);

/** 850 → "850 kg", 12_300 → "12,3 tấn". */
export const weight = (kg: number): string =>
  kg < 1000
    ? `${Math.floor(kg + 1e-6)} kg`
    : pick(kg, [
        [1e12, ' tỷ tấn'],
        [1e9, ' triệu tấn'],
        [1e6, ' nghìn tấn'],
        [1e3, ' tấn'],
      ]);

export const percent = (share: number): string => `${Math.floor(share * 100 + 1e-6)}%`;

export const decimal = (x: number, places = 1): string =>
  x.toFixed(places).replace('.', ',').replace(/,0+$/, '');

/** Seconds of a clock that runs down: 75 → "1:15". */
export function clock(seconds: number): string {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

export function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} ngày`;
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
}
