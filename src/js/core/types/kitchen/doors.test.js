import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList } from './parts.js';
import { validateKitchen } from './validate.js';
import { projectReport } from '../../export.js';
import { kitchenPreset, expectGeometryMatchesParts } from '../../test-fixtures.js';

// H 720, ніжки 100, стільниця 38, верх: відступ 550 + висота 720 → лінія верху 2128, пенал 100…2128 = 2028
const tall = zones => ({
  ...kitchenPreset('line180'),
  modules: [{ width: 600, type: 'tall', zones }],
  uppers: [],
});
const zones = (...doors) =>
  doors.map(door => ({ type: 'shelves', count: 1, height: 'auto', ...(door ? { door } : {}) }));
const doorsOf = s => computeLayout(s).modules[0].fronts.filter(f => f.key === 'part.door');

describe('петлі дверей модулів', () => {
  it('дві дверки — петлі назовні, кожна на своїй боковині', () => {
    const s = { ...kitchenPreset('line180'), modules: [{ width: 900, type: 'doors', count: 2 }], uppers: [] };
    expect(doorsOf(s).map(f => f.door.side)).toEqual(['left', 'right']);
    const G = modelGeometry(s, computeLayout(s));
    // 2 двері × 2 петлі × 2 шурупи планки; площина — внутрішня пласть боковини: 18 і 900 - 18
    const plates = G.bores.filter(b => b.use === 'hingePlate');
    expect([...new Set(plates.map(b => b.x))]).toEqual([18, 882]);
    expect(plates).toHaveLength(8);
    // 37 мм від переднього краю корпусу 560
    expect([...new Set(plates.map(b => b.z))]).toEqual([523]);
    // чашка: край дверей 3 + TB 4 + радіус 17,5
    expect(G.bores.find(b => b.use === 'hingeCup').x).toBe(24.5);
  });

  it('двері в моделі відчиняються', () => {
    const s = kitchenPreset('line180');
    const G = modelGeometry(s, computeLayout(s));
    const doors = G.boxes.filter(b => b.key === 'part.door');
    expect(doors.length).toBeGreaterThan(0);
    doors.forEach(d => expect(G.moves[d.move].swing).toBeDefined());
  });
});

describe('двері зон пенала', () => {
  it('без поля — власні двері в кожної зони', () => {
    expect(doorsOf(tall(zones(undefined, undefined)))).toHaveLength(2);
  });

  it('none — без дверей; up — одні двері на дві зони', () => {
    expect(doorsOf(tall(zones('none', undefined)))).toHaveLength(1);
    const joined = doorsOf(tall(zones(undefined, 'up')));
    expect(joined).toHaveLength(1);
    expect(joined[0].h).toBe(2022); // 2028 - 2 * 3
  });

  it('up без дверей у зоні вище — власні двері', () => {
    expect(doorsOf(tall(zones('none', 'up')))).toHaveLength(1);
  });

  it('специфікація = геометрія, отвори не перетинаються з полицею між зонами', () => {
    const s = tall(zones(undefined, 'up'));
    const L = computeLayout(s);
    expectGeometryMatchesParts(modelGeometry(s, L), partsList(s, L));
    expect(projectReport(s).P.panels.length).toBeGreaterThan(0);
  });

  it('проєкт зберігає поле door', () => {
    const s = tall(zones('none', 'up'));
    const { ok, project } = validateKitchen(s);
    expect(ok).toBe(true);
    expect(project.modules[0].zones.map(z => z.door)).toEqual(['none', 'up']);
  });
});

describe('петлі в моделі', () => {
  const s = { ...kitchenPreset('line180'), modules: [{ width: 600, type: 'doors', count: 1 }], uppers: [] };
  const G = modelGeometry(s, computeLayout(s));
  const of = (list, key) => list.filter(b => b.key === key);

  it('чашка відчиняється з дверима, планка й плече стоять на боковині', () => {
    const door = G.boxes.find(b => b.key === 'part.door');
    // 2 петлі: чашка — циліндр у кожної, на тій самій рухомій групі, що й двері
    expect(of(G.rods, 'part.hinge').map(r => r.move)).toEqual([door.move, door.move]);
    const plates = of(G.boxes, 'part.hingePlate');
    expect(plates).toHaveLength(2);
    // ліва боковина: внутрішня пласть x = 18; 37 мм від переднього краю 560, планка 24 мм завглибшки
    expect(plates[0]).toMatchObject({ x: 18, z: 511 }); // 560 - 37 - 12
    expect(plates.every(b => b.move === undefined)).toBe(true);
    // по 2 частини на петлю: ланка на дверях (рухома) й плече (нерухоме)
    expect(of(G.boxes, 'part.hinge').filter(b => b.move === undefined)).toHaveLength(2);
  });
});

describe('сторона петель одинарних дверей', () => {
  const one = { width: 600, type: 'doors', count: 1 };
  const kitchen = (modules, uppers = []) => ({ ...kitchenPreset('line180'), modules, uppers });

  it('без поля — зліва; поле модуля переносить петлі й планки', () => {
    expect(doorsOf(kitchen([one]))[0].door.side).toBe('left');
    const s = kitchen([{ ...one, hinge: 'right' }]);
    expect(doorsOf(s)[0].door.side).toBe('right');
    // планки — на внутрішній пласті правої боковини: 600 - 18
    const G = modelGeometry(s, computeLayout(s));
    expect([...new Set(G.bores.filter(b => b.use === 'hingePlate').map(b => b.x))]).toEqual([582]);
  });

  it('дві дверки — вибору немає', () => {
    const s = kitchen([{ width: 900, type: 'doors', count: 2, hinge: 'right' }]);
    expect(doorsOf(s).map(f => f.door.side)).toEqual(['left', 'right']);
    expect(computeLayout(s).modules[0].hingeSide).toBeUndefined();
  });

  it('верхній модуль', () => {
    const L = computeLayout(kitchen([one], [{ ...one, hinge: 'right' }]));
    expect(L.walls[0].uppers[0].hingeSide).toBe('right');
  });

  it('проєкт зберігає поле hinge', () => {
    const { ok, project } = validateKitchen(kitchen([{ ...one, hinge: 'right' }], [{ ...one, hinge: 'left' }]));
    expect(ok).toBe(true);
    expect([project.modules[0].hinge, project.uppers[0].hinge]).toEqual(['right', 'left']);
  });
});
