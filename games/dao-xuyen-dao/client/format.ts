/** Numbers the way they are written in Vietnamese. */

const digits = (x: number) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const UNITS: readonly (readonly [number, string])[] = [
  [1e18, ' tỷ tỷ'],
  [1e15, ' triệu tỷ'],
  [1e12, ' nghìn tỷ'],
  [1e9, ' tỷ'],
  [1e6, ' tr'],
  [1e4, 'k'],
];

/** 950 → "950", 12_340 → "12,3k", 3_400_000 → "3,4 tr". */
export function coins(x: number): string {
  for (const [size, unit] of UNITS) {
    if (x < size) continue;
    const by = size === 1e4 ? 1e3 : size;
    const n = x / by;
    const shown = n < 100 ? Math.floor(n * 10 + 1e-6) / 10 : Math.floor(n + 1e-6);
    return `${shown.toString().replace('.', ',')}${unit}`;
  }
  return digits(Math.floor(x + 1e-6));
}

/** 37 → "37 m", 12_262 → "12,2 km". */
export function depth(m: number): string {
  if (m < 1000) return `${Math.floor(m)} m`;
  const km = m / 1000;
  return km < 100
    ? `${(Math.floor(km * 10) / 10).toString().replace('.', ',')} km`
    : `${digits(Math.floor(km))} km`;
}

export const decimal = (x: number, places = 1) =>
  x.toFixed(places).replace('.', ',').replace(/,0+$/, '');

export function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} ngày`;
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
}
