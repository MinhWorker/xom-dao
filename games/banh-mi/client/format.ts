/** Numbers the way a Vietnamese market writes them. Money is kept in thousands of đồng. */

const digits = (x: number) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** 1234 → "1.234". */
export const number = (x: number) => digits(Math.floor(x));

const short = (x: number) => {
  const shown = x < 100 ? Math.floor(x * 10 + 1e-6) / 10 : Math.floor(x + 1e-6);
  return shown.toString().replace('.', ',');
};

const POWERS = ['', '', '²', '³', '⁴', '⁵', '⁶'];

/** 2.5 → "2,5k", 1250 → "1,2tr", 3.4e6 → "3,4 tỷ", 2e9 → "2 ngàn tỷ", 1e15 → "1 tỷ²" (tỷ tỷ). */
export function money(x: number): string {
  if (x <= 0) return '0đ';
  if (x < 1000) return `${short(x)}k`;
  if (x < 1e6) return `${short(x / 1e3)}tr`;
  let left = x / 1e6;
  let power = 1;
  while (left >= 1e9 && power < POWERS.length - 1) {
    left /= 1e9;
    power++;
  }
  const unit = `tỷ${POWERS[power]}`;
  if (left < 1000) return `${short(left)} ${unit}`;
  if (left < 1e6) return `${short(left / 1e3)} ngàn ${unit}`;
  return `${short(left / 1e6)} triệu ${unit}`;
}

/** 1.62 → "×1,6". */
export const times = (x: number) => `×${short(x)}`;

/** A longer time in words: "3 giờ 12 phút". */
export function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} ngày`;
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
}
