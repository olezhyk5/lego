import { describe, it, expect } from 'vitest';
import { presetIds, presetProject } from '../presets.js';
import { projectReport } from '../export.js';
import { projectAssembly } from './index.js';

const build = s => {
  const R = projectReport(s);
  return { R, A: projectAssembly(s, R) };
};
const total = (steps, field, row) =>
  steps.reduce((n, s) => n + s[field].reduce((m, r) => m + (r.row === row ? r.q : 0), 0), 0);
const qtyOf = (list, key) => list.reduce((n, e) => n + (e.key === key ? e.q : 0), 0);
// кріплення стиків, поставлені на кроках складання корпусу (поза підготовчими)
const used = (A, R, key) =>
  A.steps
    .filter(s => !['bolts', 'dowels'].includes(s.id))
    .flatMap(s => s.items)
    .reduce((n, r) => n + (R.P.items[r.row].key === key ? r.q : 0), 0);

describe.each(presetIds())('інструкція пресета %s', id => {
  const { R, A } = build(presetProject(id));

  it('кожна плита специфікації — в кроках, рівно стільки штук', () => {
    R.P.panels.forEach((p, row) => expect(total(A.steps, 'panels', row), `${p.key} ${p.a}×${p.b}`).toBe(p.q));
  });

  it('уся фурнітура й комплектація згадана в кроках', () => {
    R.P.items.forEach((item, row) => expect(total(A.steps, 'items', row), item.key).toBeGreaterThanOrEqual(item.q));
  });

  it('ексцентриків на кроках корпусу — стільки, скільки мініфіксів', () => {
    expect(used(A, R, 'part.minifix')).toBe(qtyOf(R.P.items, 'part.minifix'));
  });

  it('нерозібраними лишаються хіба доборні планки', () => {
    const other = A.steps.find(s => s.id === 'other')?.panels ?? [];
    expect(other.filter(r => R.P.panels[r.row].key !== 'part.filler')).toEqual([]);
  });

  it('починається розпакуванням і закінчується перевіркою', () => {
    expect([A.steps[0].id, A.steps.at(-1).id]).toEqual(['unpack', 'check']);
  });
});

describe('порядок збирання', () => {
  const ids = s => build(s).A.steps.map(x => x.id);

  it('тумба: боковина з горизонталями, друга боковина, задня стінка', () => {
    const order = ids(presetProject('wardrobe.tumba'));
    expect(order.indexOf('firstSideSolo')).toBeLessThan(order.indexOf('secondSide'));
    expect(order.indexOf('secondSide')).toBeLessThan(order.indexOf('back'));
    expect(order).not.toContain('drawerFronts');
    expect(order).not.toContain('rods');
  });

  it('без стільниці, мийки й цоколя, окремого від корпусу, — таких кроків немає', () => {
    const order = ids(presetProject('wardrobe.tumba'));
    ['worktop', 'appliances', 'plinth', 'rods', 'connect', 'hang', 'doors'].forEach(id =>
      expect(order).not.toContain(id),
    );
  });

  it('шафа з перегородками: полиці між ними — раніше за боковини', () => {
    const order = ids(presetProject('wardrobe.wardrobe'));
    expect(order.indexOf('inner')).toBeLessThan(order.indexOf('spanning'));
    expect(order.indexOf('spanning')).toBeLessThan(order.indexOf('firstSide'));
  });

  it('без задньої стінки замість неї — крок із діагоналями', () => {
    const order = ids({ ...presetProject('wardrobe.tumba'), settings: { back: { enabled: false, color: 'white' } } });
    expect(order).toContain('square');
    expect(order).not.toContain('back');
  });

  it('крок шухляд залежить від напрямних', () => {
    const s = presetProject('wardrobe.komod');
    expect(ids(s)).toContain('drawerUnderBox');
    expect(ids({ ...s, settings: { drawers: { runner: 'versalitePlus' } } })).toContain('drawerSideBox');
  });

  it('невидимі боковини: конфірмати й шестигранний ключ', () => {
    const s = { ...presetProject('wardrobe.tumba'), settings: { sides: { left: false, right: false } } };
    const { R, A } = build(s);
    expect(used(A, R, 'part.confirmat')).toBe(qtyOf(R.P.items, 'part.confirmat'));
    expect(A.tools.map(t => t.key)).toContain('assembly.tool.hex');
  });
});

describe('загальні дані', () => {
  it('висота для підйому — діагональ корпусу в профіль', () => {
    const s = presetProject('wardrobe.wardrobe');
    // √(2400² + 600²) = 2473,9
    expect(build(s).A.lift).toBe(Math.ceil(Math.hypot(s.H, s.D)));
    expect(build(s).A.people).toBe(2);
  });

  it('кухня без шурупів задньої стінки в специфікації — попередження', () => {
    expect(build(presetProject('kitchen.base60')).A.warnings).toEqual([{ key: 'assembly.noBackScrews' }]);
    expect(build(presetProject('wardrobe.tumba')).A.warnings).toEqual([]);
  });

  it('двері, яких немає в специфікації, — попередження', () => {
    const s = { ...presetProject('wardrobe.wardrobe'), doors: 'sliding' };
    expect(build(s).A.warnings).toEqual([{ key: 'assembly.noDoors' }]);
  });
});
