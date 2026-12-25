/** The pictures of Sudoku's rules pages. */
const tool = (page, n) => page.click(`#tools .tool:nth-child(${n})`);
const pick = (page, cell) => page.click(`[data-cell="${cell}"]`);

/** The empty cells with their digits. */
const open = (page) =>
  page.evaluate(() => {
    const { marks } = window.sudoku.state();
    const answer = window.sudoku.answer();
    return [...document.querySelectorAll('#board .cell')].flatMap((cell, i) =>
      cell.classList.contains('given') || marks[i] ? [] : [{ cell: i, digit: answer[i] }],
    );
  });

/** Moves the mouse off the page's buttons. */
async function rest({ page, sleep }, ms = 500) {
  await page.mouse.move(2, 478);
  await sleep(ms);
}

export default [
  { name: 'o-so', query: 'demo&level=68&left=34&ticks=5400', view: { width: 1280, height: 720 } },
  {
    name: 'dien-so',
    query: 'demo&level=33&left=26&ticks=2900',
    play: async (it) => {
      const [, , , { cell, digit }] = await open(it.page);
      await pick(it.page, cell);
      await it.page.keyboard.press(String(digit));
      await rest(it);
    },
  },
  {
    name: 'trung-so',
    query: 'demo&level=62&left=20',
    crop: { x: 0, y: 0, w: 470 },
    play: async (it) => {
      await pick(it.page, 0);
      await it.page.keyboard.press('9');
      await rest(it);
    },
  },
  {
    name: 'ghi-nhap',
    query: 'demo&level=95&left=30&ticks=9000',
    play: async (it) => {
      await tool(it.page, 4);
      await tool(it.page, 3);
      await rest(it);
    },
  },
  {
    name: 'goi-y',
    query: 'demo&level=95&left=22&ticks=9000',
    play: async (it) => {
      await tool(it.page, 5);
      await rest(it, 450);
    },
  },
  {
    name: 'bac-kho',
    query: 'demo&level=69&solved=9&left=20',
    play: async (it) => {
      await it.page.click('#list');
      await rest(it);
    },
  },
];
