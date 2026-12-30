import scenes from '../lo-ren.mjs';

const of = (name, as) => ({ ...scenes.find((s) => s.name === name), name: as });

export default [of('ren', 'bua'), of('danh', 'tran'), of('vat-lieu', 'ke')];
