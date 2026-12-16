import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList } from './parts.js';
import { project } from '../../test-fixtures.js';

// Одна секція: W 600 → ширина 564 (600 - 2*18), D 400 → наповнення на всю глибину
const withRod = (zones = [{ type: 'rod', height: 'auto' }]) => project([{ width: 'auto', zones }], { W: 600, D: 400 });
const items = (s, key) => partsList(s, computeLayout(s)).items.filter(p => p.key === key);
const rods = (s, key) => modelGeometry(s, computeLayout(s)).rods.filter(r => r.key === key);

describe('зона rod — штанга на торцевих тримачах', () => {
  it('у специфікації штанга на 8 мм коротша за секцію і 2 тримачі', () => {
    const s = withRod();
    expect(items(s, 'part.rod')).toEqual([
      { key: 'part.rod', size: { key: 'itemSize.rod', params: { w: 556 } }, q: 1 }, // 564 - 8
    ]);
    expect(items(s, 'part.rodHolder')).toEqual([{ key: 'part.rodHolder', size: { key: 'itemSize.rodHolder' }, q: 2 }]);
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
