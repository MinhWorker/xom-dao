/** Marks every Game's guide of a new player as seen in `context`, so that it covers nothing a script taps. */
export const skipGuides = (context) =>
  context.addInitScript(() => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      return String(key).startsWith('xomdao:guide:') ? 'done' : get.call(this, key);
    };
  });
