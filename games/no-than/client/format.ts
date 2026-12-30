/** Numbers the way they are written in Vietnamese. */
const digits = (x: number) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const UNITS = [
  [1e15, ' tỷ tỷ'],
  [1e12, ' ngàn tỷ'],
  [1e9, ' tỷ'],
  [1e6, 'tr'],
  [1e4, 'k'],
] as const;

/** 950 → "950", 9_400 → "9.400", 12_340 → "12,3k", 1_234_000 → "1,23tr". */
export function amount(n: number): string {
  const whole = Math.floor(n + 1e-6);
  const unit = UNITS.find(([least]) => whole >= least);
  if (!unit) return digits(whole);
  const [least, name] = unit;
  const x = n / (least === 1e4 ? 1e3 : least);
  if (x >= 1e4) return `${x.toExponential(2).replace('.', ',').replace('e+', 'e')}${name}`;
  const places = x < 10 ? 100 : x < 100 ? 10 : 1;
  const shown = Math.floor(x * places + 1e-6) / places;
  return `${places === 1 ? digits(shown) : String(shown).replace('.', ',')}${name}`;
}

export const decimal = (x: number, places = 2): string => {
  const text = x.toFixed(places);
  return text.includes('.') ? text.replace(/\.?0+$/, '').replace('.', ',') : text;
};
export const percent = (share: number): string => `${decimal(share * 100, 1)}%`;

export function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} ngày`;
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
}
