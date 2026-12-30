/** Every level as it was thought up (`readLevel` in `server/game/levels.ts` says how to read one). */
const HILL = '-14,0 9,0 12,1.6 21,1.6 24,0 40,0';
const STEPS = '-14,0 11,0 11,1.5 15,1.5 15,3 20,3 20,0 40,0';
const VALLEY = '-14,0 8,0 10,1.8 12,1.8 14,-0.2 19,-0.2 21,1.8 24,1.8 26,0 40,0';
const RIVER = '-14,0 8.5,0 ~ 12,0.4 18,0.4 ~ 21,0.4 40,0.4';
const BANK = '-14,0 9,0 ~ 15,1 23,1 25,0 40,0';
const ISLE = '-14,0 7,0 ~ 11,0.6 14,0.6 ~ 16.5,0.6 19.5,0.6 ~ 22,0.6 40,0.6';
const PEAK = '-14,0 10,0 14,3.4 18,3.4 22,0 40,0';
const CLIFF = '-14,0 14,0 14,4 20,4 22,2 40,2';
const STAIR = '-14,0 10,0 10,1 14,1 14,2 18,2 18,3 23,3 23,0 40,0';

export const DESIGNS = {
  dong: [
    'ccc/./tp13 tp15 m14 tb14 g14',
    'ccc/./tp12 tp14 m13 tb13 tr13 tp17 tp19 g18 tb18 m18',
    'cccc/./tp12.6 tp15.4 m14 tl14 tp13 tp15 m14 tb14 tr14 g17.5 m19',
    'ooc/./tp12 tp12.45 tp15.4 m13.8 tl13.9 th13 th14.8 m13.9 tb13.9 g17',
    `coo/${HILL}/tp13 tp15 m14 tb14 tp17 tp19 g18 tb18 tr18 m16@1.7`,
    'cooc/./=16,3.4,5 tp14.2 tp16.2 m15.2 tb15.2 m17.7 g12.5@0 th12 m15@0 th17.4@0',
    'occo/./tc12 tc12 tp14.2 tp16.2 M15.2 tb15.2 th14.4 th16 g15.2 tb15.2 tr15.2 tc18.5 m18.5',
    `ooccc/${STEPS}/tp11.6 tp13.6 m12.6 tb12.6 tp15.8 tp18.8 M17.3 tl17.3 th16.4 th18.2 m17.3 tb17.3 tr17.3 g22`,
  ],
  lo: [
    'nnc/./sp12.5 sp14.5 m13.5 sb13.5 sh12.7 sh14.3 m13.5 sb13.5 g13.5',
    'nco/./so11.5 so12.5 so13.5 tl12.5 m12.5 sp16 sp18 m17 sb17 sr17 g19.5',
    'nnoc/./tp12 tp14.8 m13.4 sl13.4 sp12.4 sp14.4 g13.4 sb13.4 m13.4 sp17.5 sk17.5 m17.5',
    `nnc/${HILL}/sp13 sp15 m14 sb14 sp17 sp19 m18 sb18 sp14.8 sp17.2 g16 sb16 m16`,
    'onnc/./dp12 tp15.6 m13.8 sl13.8 sh12.4 sh15.2 H13.8 sl13.8 g13 m14.6 sk18 sk18 m18',
    'nnoo/./=14,2.6,3.6 =18.5,4.6,3.6 sh13 sh15 m14 sb14 sh17.5 sh19.5 m18.5 sb18.5 m14@0 g18.5@0 sp12@0 sp16@0',
    `noccn/${STAIR}/sk10.6 sk10.6 m12.2 sp15 sp17 m16 sb16 sr16 sp18.8 sp21.6 H20.2 sl20.2 sh19.4 sh21 g20.2 sb20.2 m20.2`,
    'nnoocc/./dc12 sp14 sp16.6 M15.3 sl15.3 sp14.4 sp16.2 m15.3 sb15.3 sh14.6 sh16 g15.3 sb15.3 sr15.3 tp18.8 tp20.8 M19.8 tb19.8 sk19.8 m19.8',
  ],
  ben: [
    `ssc/${BANK}/dp16 dp18 m17 db17 th16.2 th17.8 g17 tb17 m20.5`,
    `sco/${RIVER}/tp12.6 tp14.6 m13.6 tb13.6 m13.6 tk16.6 tk16.6 m16.6 tp22 tp24 g23 tb23 m23`,
    `ssoc/${ISLE}/dp11.4 dp13.4 M12.4 db12.4 tp17 tp19 m18 tb18 tr18 dk23 g23 m25`,
    `sosn/${BANK}/dp15.8 dp18.6 m17.2 dl17.2 dp16.2 dp18.2 H17.2 db17.2 sk16.6 sk17.8 g17.2 m21`,
    `ssnc/${RIVER}/=10.2,3,2.2 =19.5,4,2 m10.2 dk12.6 dk12.6 dp14.4 dp16.6 M15.5 db15.5 sp14.8 sp16.2 m15.5 sb15.5 g19.5`,
    `sonsc/${CLIFF}/dp14.8 dp17.6 m16.2 dl16.2 th15 th17.4 m16.2 tl16.2 g16.2 m12 dk10.5 dk10.5 m18.9`,
    `scosn/${ISLE}/=14.6,4,3.2 tp13.6 tp15.6 M14.6 tb14.6 sk14.6 g14.6 dk11.4 dk11.4 dk12.6@1 dk12.6@2 m12@3 dp17 dp19 H18 db18 m18`,
    `ssoocn/${BANK}/dc15.8 dp17 dp19.8 M18.4 dl18.4 dp17.4 dp19.4 H18.4 db18.4 th17.6 th19.2 g18.4 tb18.4 tr18.4 dc21.2 m21.2 m15.8`,
  ],
  doi: [
    'uuc/./dp11 dp11.45 dc15 m13.4 m16.6 g14.8/0',
    `uco/${HILL}/tp13 tp15 m14 tb14 tr14 dp17 dk17 m18.2 g19.6/-3`,
    'uous/./=14,4,5 dk12.2 m13.6 tp15.6 g14.6 th13.4@0 th15.4@0 m14.4@0 tb14.4@2 m17.8@0/2',
    `uunc/${PEAK}/dp14.6 dp17.2 m15.9 dl15.9 g15.9 m15 m23 dk24 m9/-4`,
    `suuo/${STAIR}/dk10.6 dk10.6 dk10.6 m12 dk14.6 dk14.6 M16 dk18.6 dk18.6 H20.2 g21.8/3`,
    `uusnc/${VALLEY}/dp10.5 m11.4 dp15 dp18 M16.5 dl16.5 sp15.6 sp17.4 g16.5 sb16.5 m16.5 m22.5 dk21.7/-3`,
    'suuoo/./=12.5,5,3 =18.5,3,4 dk11.6 m12.6 dp17.2 dp19.6 m18.4 db18.4 g18.4 dp13@0 dp15.8@0 H14.4@0 dl14.4@2 m14.4@3 m18.5@0/4',
    `ssuuoc/${CLIFF}/dc14.9 dc14.9 dp16.2 dp19 M17.6 dl17.6 dp16.6 dp18.6 H17.6 db17.6 g17.6 m12.6 dk11 dk11 dk11 m23/-5`,
  ],
  rap: [
    'jcc/./dk12 x13.4 dk14.8 tl13.4 m13.4 dp16.6 dp18.6 m17.6 db17.6 x17.6 g20.4',
    'jjo/./dp12 dp15 M13.5 dl13.5 dp12.4 dp14.6 m13.5 db13.5 x13.5 m17 g18 dk19',
    `cjuo/${HILL}/z8.2 z8.2 tp13 tp15 x14 tb14 m14 dp17 dp19.4 H18.2 dl18.2 x17.6 m18.8 g20.5`,
    'jsoc/./z11.5 z11.5 dp13.5 dp16.3 M14.9 dl14.9 sp13.9 sp15.9 m14.9 sb14.9 x14.9 dk18.5 x18.5 m18.5 g20.2',
    `jjunc/${RIVER}/=10.2,3.2,2 m10.2 x12.6 dk13.5 tb13.1 g13.1 dp14.9 dp17.4 H16.1 dl16.1 x15.5 m16.6 m22.5 dk21.6 dk21.6 z24 m24`,
    `sjjoc/${STEPS}/dk11.6 x12.6 dk13.6 dl12.7@3 m12.7 dp15.8 dp18.8 M17.3 dl17.3 dp16.2 dp18.4 H17.3 dl17.3 x17.3 g22 m23.5/3`,
    `jjssuo/${STAIR}/dc11 m12.4 dp14.8 dp17 M15.9 db15.9 x15.9 sk15.9 m15.9 dp18.8 dp21.6 Q20.2 dl20.2 dp19.2 dp21.2 g20.2 db20.2 dr20.2 x24 m25.2/-3`,
    'sojusj/./dc11.2 dc11.2 m11.2 dp13.4 dp15.2 dp18 dp19.8 K16.6 dl14.8 dl18.4 dp13.6 dp15.6 H14.6 db14.6 dp17.6 dp19.6 Q18.6 db18.6 tl16.6 x13.9@5.4 x19.3@5.4 th15.6 th17.6 g16.6 tb16.6 tr16.6 m22 dk23',
  ],
} as const;
