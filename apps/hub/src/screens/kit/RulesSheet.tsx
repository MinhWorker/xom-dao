import { useState } from 'react';
import { GAMES, type HubGame, type RulesPage } from '../../games.js';
import { Button } from '../../kit/index.js';
import { RulesPager } from '../rules/RulesPager.js';
import screen from '../Screen.module.css';
import styles from './RulesSheet.module.css';

const PREFIX = '#rules';
const SAMPLE_ID = 'mau';

const TEXT =
  'Mỗi lượt, bạn gieo hai viên xúc xắc rồi đi đúng số ô đó theo chiều kim đồng hồ. Dừng ở ô đất trống thì được mua, dừng ở đất người khác thì phải trả tiền thuê. **Đổ đôi** được đi thêm một lượt, nhưng đổ đôi *ba lần* liền thì vào tù ngay và mất lượt kế tiếp đó.';

/** The most `hub-assets` lets a page hold: 260 characters, 24 in a title, 5 items, 5 rows of 3. */
const SAMPLE_PAGES: Omit<RulesPage, 'image'>[] = [
  { title: 'Trang chữ dài nhất có thể', blocks: [{ kind: 'text', text: TEXT }] },
  {
    title: 'Thưởng và phạt cuối ván',
    blocks: [
      {
        kind: 'table',
        head: ['Bài', 'Điểm', 'Ghi chú'],
        rows: [
          ['Tứ quý', '+13 lá', 'Chặt được một heo'],
          ['Ba đôi thông', '+6 lá', 'Chặt heo khi đến lượt'],
          ['Bốn đôi thông', '+13 lá', 'Chặt bất cứ lúc nào'],
          ['Thối heo đỏ', '−6 lá', 'Còn trên tay khi hết ván'],
          ['Cóng', '−26 lá', 'Chưa đánh được lá nào'],
        ],
      },
    ],
  },
  {
    title: 'Nghiêng thuyền đổi hướng',
    blocks: [
      {
        kind: 'list',
        items: [
          'Chạm vào ruộng trống để gieo lúa, chờ lúa chín rồi gặt.',
          'Lúa gặt xong vào **kho**, đầy kho thì phải bán.',
          'Khách trả giá cao hơn chợ nhưng *chỉ chờ một lúc*.',
          'Trời mưa lúa lớn nhanh gấp đôi.',
          'Đi vắng, nhà vẫn làm và vẫn có tiền.',
        ],
      },
    ],
  },
  { title: 'Ngắn', blocks: [{ kind: 'text', text: 'Hết giờ, ai nhiều điểm nhất thắng.' }] },
];

function sample(): HubGame | undefined {
  const base = GAMES[0];
  return (
    base && {
      ...base,
      manifest: { ...base.manifest, id: SAMPLE_ID, name: 'Trang mẫu' },
      rules: Array.from({ length: 10 }, (_, i) => {
        const page = SAMPLE_PAGES[i % SAMPLE_PAGES.length] as (typeof SAMPLE_PAGES)[number];
        const { art } = GAMES[i % GAMES.length] ?? base;
        return {
          ...page,
          title: i < SAMPLE_PAGES.length ? page.title : `${i + 1} ${page.title}`.slice(0, 24),
          image: { url: art.card, alt: '' },
        };
      }),
    }
  );
}

const SHEET = [sample(), ...GAMES].filter((game) => game !== undefined);

/** The Game the address names, as in `#rules/caro`. */
const named = () => SHEET.find((game) => location.hash === `${PREFIX}/${game.manifest.id}`) ?? null;

export const isRulesHash = (hash: string) => hash === PREFIX || hash.startsWith(`${PREFIX}/`);

/**
 * `/dev/kit#rules`, dev only: opens any built Game's rules, or sample pages as full as they may be,
 * with no Room and no server; `#rules/<game id>` and `#rules/mau` open one at once.
 */
export function RulesSheet() {
  const [game, setGame] = useState(named);
  const show = (next: HubGame | null) => {
    history.replaceState(null, '', next ? `${PREFIX}/${next.manifest.id}` : PREFIX);
    setGame(next);
  };
  return (
    <main className={screen.screen}>
      <h1 className={screen.brand}>Luật chơi</h1>
      <ul className={styles.sheet}>
        {SHEET.map((each) => (
          <li key={each.manifest.id}>
            <Button onClick={() => show(each)}>
              {each.manifest.name} · {each.rules.length}
            </Button>
          </li>
        ))}
      </ul>
      {game && <RulesPager game={game} onClose={() => show(null)} />}
    </main>
  );
}
