import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList } from './parts.js';
import { projectReport } from '../../export.js';
import { project } from '../../test-fixtures.js';

// Одна секція: W 600 → ширина 564 (600 - 2*18), D 400 → наповнення на всю глибину
const withRod = (zones = [{ type: 'rod', height: 'auto' }]) => project([{ width: 'auto', zones }], { W: 600, D: 400 });
const items = (s, key) => partsList(s, computeLayout(s)).items.filter(p => p.key === key);
const rods = (s, key) => modelGeometry(s, computeLayout(s)).rods.filter(r => r.key === key);

describe('зона rod — штанга на торцевих тримачах', () => {
  it('у специфікації штанга на 8 мм коротша за секцію і 2 тримачі', () => {
    const s = withRod();
    expect(items(s, 'part.rod')).toEqual([
      { key: 'part.rod', size: { key: 'itemSize.rod', params: { w: 556 } }, q: 1, color: 'chrome' }, // 564 - 8
    ]);
    expect(items(s, 'part.rodHolder')).toEqual([
      { key: 'part.rodHolder', size: { key: 'itemSize.rodHolder' }, q: 2, color: 'chrome' },
    ]);
  });

  it('тримачі сумуються по всіх штангах', () => {
    const s = withRod([
      { type: 'rod', height: 'auto' },
      { type: 'rod', height: 'auto' },
    ]);
    expect(items(s, 'part.rodHolder')[0].q).toBe(4); // 2 штанги × 2
  });

  it('у 3D тримач — фланець на стінці секції й чашка всередину, з обох боків', () => {
    const s = withRod();
    const [rod] = rods(s, 'part.rod');
    const holders = rods(s, 'part.rodHolder');
    expect(holders).toHaveLength(4); // 2 тримачі × (фланець + чашка)
    // усі на осі штанги
    holders.forEach(h => expect([h.y, h.z]).toEqual([rod.y, rod.z]));
    // фланці 3 мм впритул до стінок 18 і 18 + 564 = 582; чашки по 12 мм усередину від фланців
    expect(holders.map(h => [h.x, h.len])).toEqual([
      [18, 3],
      [21, 12],
      [579, 3], // 582 - 3
      [567, 12], // 579 - 12
    ]);
    // штанга 556 мм посередині: 18 + 4 = 22 .. 582 - 4 = 578 — між фланцями (21 і 579), заходить у чашки
    expect([rod.x, rod.x + rod.len]).toEqual([22, 578]);
    // чашка охоплює овальну штангу
    holders.forEach(h =>
      expect(h.r > rod.r && /** @type {number} */ (h.ry) > /** @type {number} */ (rod.ry)).toBe(true),
    );
  });
});

describe('кріплення тримачів штанги', () => {
  // отвори Ø 2,5 у плитах key специфікації, по рядках
  const screwHoles = (s, key) =>
    projectReport(s)
      .P.panels.filter(p => p.key === key)
      .map(p => p.holes.filter(h => h.d === 2.5));

  it('3 шурупи на тримач', () => {
    expect(items(withRod(), 'part.rodScrew')).toEqual([
      { key: 'part.rodScrew', size: { key: 'itemSize.rodScrew' }, q: 6 }, // 2 тримачі × 3
    ]);
  });

  it('отвори 2,5 × 12 на внутрішніх пластях боковин посередині глибини', () => {
    // верх зони 2000 - 18 = 1982, верх тримача на 40 нижче = 1942; отвори на 5, 15 і 37 нижче: 1937, 1927, 1905;
    // боковина стоїть на ніжках у торці 8 мм, тож від її низу на 8 менше; глибина 400 / 2 = 200
    const at = side => [1929, 1919, 1897].map(x => ({ side, x, y: 200, d: 2.5, depth: 12, use: 'rodHolder' }));
    expect(screwHoles(withRod(), 'part.side')).toEqual([at('f1'), at('f2')]);
  });

  it('тримач 44 мм: перший отвір 5 мм від верху, останній 7 мм від низу', () => {
    const s = withRod();
    const flange = rods(s, 'part.rodHolder')[0];
    const ys = modelGeometry(s, computeLayout(s))
      .bores.filter(b => b.dir === -1)
      .map(b => b.y);
    const ry = /** @type {number} */ (flange.ry);
    expect(flange.y + ry - ys[0]).toBe(5);
    expect(ys[2] - (flange.y - ry)).toBe(7);
  });

  it('штанги по обидва боки перегородки зсунуті на 8 мм, щоб отвори не зустрілися', () => {
    const rodSection = () => ({ width: 'auto', zones: [{ type: 'rod', height: 'auto' }] });
    const s = project([rodSection(), rodSection(), rodSection()], { W: 1800 });
    // глибина 600: посередині 300, у секції 2 — 300 - 8, секція 3 знову посередині
    expect(rods(s, 'part.rod').map(r => r.z)).toEqual([300, 292, 300]);
    screwHoles(s, 'part.divider').forEach(h => expect(h).toHaveLength(6)); // по 3 з кожного боку
  });

  it('кріплення полиці сусідньої секції оминає отвори тримача', () => {
    // верх зони штанги 1982, отвір на 1905; порожня зона сусідньої секції 68 мм → вісь полиці 1982 - 68 - 9 = 1905
    // глибина 190: стик полиці коротший за 200 мм — мініфікс посередині, саме навпроти тримача
    const sections = [
      { width: 'auto', zones: [{ type: 'rod', height: 'auto' }] },
      {
        width: 'auto',
        zones: [
          { type: 'empty', height: 68 },
          { type: 'empty', height: 'auto' },
        ],
      },
    ];
    const s = project(sections, { D: 190 });
    const holes = projectReport(s)
      .P.panels.find(p => p.key === 'part.divider')
      .holes.filter(h => h.side === 'f1' || h.side === 'f2');
    const screws = holes.filter(h => h.d === 2.5);
    expect(screws).toHaveLength(3);
    const level = holes.filter(h => h.d !== 2.5 && h.x === screws[2].x);
    expect(level).toHaveLength(3); // мініфікс + 2 шканти на тій самій висоті, що нижній шуруп
    level.forEach(h => expect(Math.abs(h.y - screws[2].y)).toBeGreaterThanOrEqual((h.d + 2.5) / 2 + 2));
  });
});

describe('попередження про провисання', () => {
  const rodLong = W =>
    computeLayout(project([{ width: 'auto', zones: [{ type: 'rod', height: 'auto' }] }], { W })).warns.filter(
      m => m.key === 'check.rodLong',
    );

  it('штанга до 900 мм включно — без попередження, довша — з довжиною штанги', () => {
    expect(rodLong(944)).toEqual([]); // 944 - 2*18 - 8 = 900
    expect(rodLong(945)[0].params.w).toBe(901);
  });
});

describe('колір штанги (rodColor)', () => {
  const colored = rodColor => withRod([{ type: 'rod', height: 'auto', ...(rodColor ? { rodColor } : {}) }]);
  const colors = s => [items(s, 'part.rod')[0].color, items(s, 'part.rodHolder')[0].color];
  const looks = s => [...rods(s, 'part.rod'), ...rods(s, 'part.rodHolder')].map(r => r.look);

  it('без поля — хром', () => {
    expect(colors(colored())).toEqual(['chrome', 'chrome']);
    expect(new Set(looks(colored()))).toEqual(new Set(['rodChrome']));
  });

  it('штанга й тримачі в кольорі зони', () => {
    expect(colors(colored('black'))).toEqual(['black', 'black']);
    expect(new Set(looks(colored('black')))).toEqual(new Set(['rodBlack']));
    expect(new Set(looks(colored('white')))).toEqual(new Set(['rodWhite']));
  });

  it('штанги різних кольорів — окремі рядки специфікації', () => {
    const s = withRod([
      { type: 'rod', height: 'auto', rodColor: 'white' },
      { type: 'rod', height: 'auto' },
    ]);
    expect(items(s, 'part.rod').map(i => [i.color, i.q])).toEqual([
      ['white', 1],
      ['chrome', 1],
    ]);
  });
});
