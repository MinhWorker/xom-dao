/**
 * The levels, chapter by chapter. Each thing is `kind x y roll turn size` in its goal pose (`Pose` in
 * `shadow.ts`); `lamps` is how far each of two lamps is
 * from the middle: every thing then casts two shadows.
 */
export const DATA: readonly { id: string; lamps?: number; goal: string }[] = [
  { id: 'ca', goal: 'khe -1 0 0 6 6, quat 1.2 0 18 0 3' },
  { id: 'long-den', goal: 'vong 0 1.1 0 0 6, khe 0 1.1 0 0 5, dua 0 -2.4 0 0 3' },
  { id: 'tho', goal: 'buoi 0 -1.2 0 0 6, dep -1 1.6 1 0 3, dep 0.9 1.6 23 0 3' },
  { id: 'vit', goal: 'bat 0.7 -1.3 0 0 6, muoi -1.5 0.5 13 0 3, ot -2.6 1.7 23 0 1' },
  { id: 'thuyen', goal: 'bat 0 -2 0 0 6, dua -0.3 1 0 0 5, quat 0 0 21 0 5' },
  { id: 'oc-sen', goal: 'dep 0 -2 6 0 6, buoi 0.5 0 0 0 6, kep -2.6 -0.6 1 0 2' },
  { id: 'meo', goal: 'toi 0 -1.8 0 0 6, buoi 0 1.2 0 0 4, cole 0 1 0 0 4, liem 2.2 -2 18 0 3' },
  {
    id: 'cua',
    goal: 'khe 0 -0.8 0 6 5, luoc 0 -1.9 0 0 6, cole -2.4 0.8 3 0 4, cole 2.4 0.8 21 0 4',
  },

  { id: 'rua', goal: 'bat 0.4 0.3 12 0 6, ghe 0.4 -0.8 0 2 5, muoi -1.6 0 21 0 3' },
  { id: 'chuot', goal: 'toi 0 -0.6 6 0 6, non -0.6 0.9 0 6 0, liem 2.9 -0.4 15 0 4' },
  {
    id: 'trau',
    goal: 'chuoi 0 1.2 0 0 6, la 0 -1.2 0 1 5, trung -1.9 0.1 5 0 2, trung 1.9 0.1 19 0 2',
  },
  { id: 'voi', goal: 'buoi 1.5 0.3 0 0 6, am -1.2 0.9 0 12 5, ghe 0.8 -1.7 0 0 6' },
  {
    id: 'buom',
    goal: 'la -1.8 1 7 1 5, la 1.8 1 17 1 5, la -1.3 -1.5 10 1 3, la 1.3 -1.5 14 1 3, kep 0 0.8 12 0 4',
  },
  { id: 'co', goal: 'toi 0.8 0 18 0 5, dua 0.6 -2.6 0 0 3, muoi -1 1.4 13 6 4, ot -2.2 2.8 1 0 3' },
  {
    id: 'sen',
    goal: 'toi 0 1.4 0 0 6, toi -1.2 1.2 3 0 5, toi 1.2 1.2 21 0 5, dua 0 -2.4 0 0 4, non 1.8 -2.4 0 4 3',
  },
  {
    id: 'coc',
    goal: 'bat 0 0 12 0 6, buoi -1.05 1.4 0 0 0, buoi 1.05 1.4 0 0 0, chuoi -1.6 -1.1 21 0 4, chuoi 1.6 -1.1 3 0 4',
  },

  {
    id: 'cay-da',
    goal: 'choi 0 -1.4 0 0 6, buoi -1.8 1.1 0 0 5, buoi 1.8 1.1 0 0 5, buoi 0 2.3 0 0 6',
  },
  { id: 'cong', goal: 'quat 0 0.4 0 0 6, toi 0 -1 0 0 4, kep 0 -2.9 0 0 2' },
  {
    id: 'chuon',
    goal: 'dua 0 -0.6 0 0 5, buoi 0 2.2 0 0 0, dep -1.9 1.2 5 0 4, dep 1.9 1.2 19 0 4, dep -1.6 -0.2 7 0 3, dep 1.6 -0.2 17 0 3',
  },
  {
    id: 'lon',
    goal: 'buoi 0.4 0 0 0 6, bat -1.6 -0.2 6 0 1, la -0.5 1.5 2 1 1, ghe 0.4 -1.7 0 2 4, vong 2.4 0.6 0 0 0',
  },
  {
    id: 'tom',
    goal: 'chuoi -0.4 0.2 12 0 6, luoc -0.7 0.1 0 0 2, quat 2.1 -0.7 16 0 1, dua -3.4 1.4 4 0 2, dua -3.6 0.6 6 0 1',
  },
  {
    id: 'bom',
    goal: 'buoi 0 2 0 0 2, toi 0 3.2 0 0 0, pheu 0 -0.6 12 0 5, quatmo 2.1 0.6 22 0 4, kep 0 -3 0 0 2',
  },
  {
    id: 'ngua',
    goal: 'khe 0.6 0 0 6 5, bua -1.9 1 2 0 4, ghe 0.6 -1.6 0 2 5, choi 2.9 -0.2 3 0 1',
  },
  {
    id: 'ca-sau',
    goal: 'luoc -2.3 0.5 0 0 4, luoc -2.3 -0.9 13 0 4, dep 0.6 -0.2 18 0 6, ot 3.6 -0.2 12 0 5, ghe 0.6 -1 0 2 1, buoi -1 0.8 0 0 0',
  },

  { id: 'doi-chuot', lamps: 0.75, goal: 'toi 0 -0.4 6 0 5, trung 0.2 1 0 6 5, ot 1.6 0 0 0 5' },
  { id: 'choi-trau', lamps: 1.15, goal: 'chuoi 0 1 0 0 3, la 0 -0.8 0 1 3' },
  { id: 'cu', lamps: 0.5, goal: 'toi 0 1.4 0 0 5, buoi 0 -0.6 0 0 4, chai 0 -2 12 0 3' },
  { id: 'xe-do', lamps: 0.5, goal: 'banh 0 0.2 0 0 5, trung 0 -1.3 0 6 5, dua 0 1.8 6 0 5' },
  {
    id: 'doi',
    lamps: 0.75,
    goal: 'buoi 0 0.4 0 0 0, toi 0 -0.6 12 0 0, chuoi 0 0.9 12 0 4, chuoi 0 1.2 12 0 6',
  },
  { id: 'tam-cam', lamps: 1.05, goal: 'non 0 2.4 0 0 4, trung 0 1.4 0 0 4, pheu 0 -1.2 12 0 4' },
  { id: 'xe-dap', lamps: 0.75, goal: 'vong 0 -1.4 0 0 5, moc 0 -0.2 0 0 1, dua 0.4 0.3 2 0 2' },
  { id: 'cong-lang', lamps: 0.75, goal: 'chai 0 -1.6 0 0 5, non 0 1.4 0 0 3, non 0 2.4 0 0 0' },

  {
    id: 'tao',
    goal: 'khe -0.6 -1.6 0 6 6, quat 1.7 -1.6 18 0 3, pheu -0.4 0.8 12 0 3, buoi -0.4 2.3 0 0 1, dua -0.4 3 6 0 3, bat -0.4 3.4 12 0 0',
  },
  {
    id: 'hang',
    goal: 'chuoi 0 -1.4 1 0 6, pheu -0.5 -0.2 12 0 3, buoi -0.5 1.4 0 0 0, toi -0.5 2 0 0 0, trung 1.5 -0.5 0 0 2, kep 1.5 0.7 0 0 0, khe 3 2.6 0 0 1',
  },
  {
    id: 'gong',
    goal: 'dua 0 1.4 6 0 6, bat -2.8 -0.6 0 0 4, bat 2.8 -0.6 0 0 4, moc -2.8 0.5 0 0 2, moc 2.8 0.7 0 0 2, non 0 3.3 0 0 1, trung 0 2.2 0 0 2, pheu 0 -0.4 12 0 5',
  },
  {
    id: 'rua-guom',
    goal: 'bat 0.8 -0.8 12 0 6, ghe 0.8 -2 0 2 5, muoi -1.5 -0.4 15 0 4, dua -2.6 1.7 0 0 4, kep -2.6 3 6 0 0',
  },
  {
    id: 'teu',
    goal: 'buoi 0 2 0 0 3, trung -0.8 3.1 2 0 0, trung 0.8 3.1 22 0 0, pheu 0 -0.4 12 0 6, quat 2.8 1 22 0 2, chuoi -1.6 0.2 20 0 3, kep 0 -3 0 0 3',
  },
  {
    id: 'giong',
    goal: 'khe 0.6 -0.8 0 6 5, bua -1.9 0.2 2 0 4, ghe 0.6 -2.4 0 2 5, choi 2.9 -1 3 0 1, pheu 0.4 1.2 12 0 2, buoi 0.4 2.5 0 0 0, dua 1.8 2.2 21 0 4',
  },
  {
    id: 'lac',
    goal: 'toi 0 0 18 0 5, dua -3.4 1 19 0 2, trung -1.6 1 5 0 3, quat 0.6 1.2 22 0 4, quat 0.6 -0.8 14 0 2, choi 2.6 -0.2 5 0 3, ot -0.7 1.7 23 0 2',
  },
  {
    id: 'rong',
    goal: 'cole -3.8 1.6 2 0 2, chuoi -1.5 -0.3 0 0 4, chuoi 1.9 0.4 12 0 4, ot 4.6 -0.4 20 0 2, luoc 1.9 1.6 12 0 2, ot -3 2.4 0 0 1, kep -1.4 -1.6 0 0 1, kep 2 -0.2 0 0 1',
  },
];
