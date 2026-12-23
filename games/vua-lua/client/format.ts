/** Numbers the way a Vietnamese market writes them. Money is kept in thousands of đồng. */

const digits = (x: number) => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** 1234 → "1.234". */
export const number = (x: number) => digits(Math.floor(x));

const short = (x: number) => {
  const shown = x < 100 ? Math.floor(x * 10 + 1e-6) / 10 : Math.floor(x + 1e-6);
  const [whole = '0', part] = shown.toString().split('.');
  return part ? `${digits(Number(whole))},${part}` : digits(Number(whole));
};

/** 2.5 → "2,5k", 1250 → "1,2tr", 3_400_000 → "3,4 tỷ". */
export function money(x: number): string {
  if (x < 1000) return `${x < 20 ? short(x) : Math.floor(x + 1e-6)}k`;
  if (x < 1_000_000) return `${short(x / 1000)}tr`;
  return `${short(x / 1_000_000)} tỷ`;
}

/** Seconds as "1:05". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A longer time in words: "3 giờ 12 phút". */
export function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} ngày`;
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
}
