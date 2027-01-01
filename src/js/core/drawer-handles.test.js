import { describe, it, expect } from 'vitest';
import { projectReport, projectGeometry } from './export.js';
import { getType } from './registry.js';
import { parseProject } from './store.js';
import { project, kitchen } from './test-fixtures.js';

const drawers = (count, extra = {}) => ({ type: 'drawers', count, height: 400, ...extra });
const cabinet = (zones, handle) => ({
  ...project([{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }, ...zones] }]),
  ...(handle ? { settings: { drawers: { runner: 'quadroV6', handle } } } : {}),
});
const itemsOf = (s, key) =>
  projectReport(s)
    .P.items.filter(i => i.key === key)
    .map(i => [i.size.key, i.q]);
const handles = s => projectGeometry(s, getType(s.type).layout(s)).boxes.filter(b => b.key === 'part.handle').length;
const handleBores = s =>
  projectReport(s)
    .P.panels.filter(p => p.key === 'part.drawerFront')
    .flatMap(p => p.holes ?? [])
    .filter(h => h.d === 5).length;

describe('ручки шухляд', () => {
  it('за замовчуванням — з ручками', () => {
    const s = cabinet([drawers(2)]);
    expect(itemsOf(s, 'part.handle')).toEqual([['itemSize.handle', 2]]);
    expect(itemsOf(s, 'part.runner').map(([k]) => k)).toEqual(['itemSize.runner']);
    expect(handles(s)).toBe(2);
  });

  it('none — без ручок, гвинтів і отворів, напрямні звичайні', () => {
    const s = cabinet([drawers(2)], 'none');
    expect(itemsOf(s, 'part.handle')).toEqual([]);
    expect(itemsOf(s, 'part.handleScrew')).toEqual([]);
    expect(handles(s)).toBe(0);
    expect(handleBores(s)).toBe(0);
    expect(itemsOf(s, 'part.runner')).toEqual([['itemSize.runner', 2]]);
  });

  it('push — без ручок, напрямні push-to-open', () => {
    const s = cabinet([drawers(2)], 'push');
    expect(itemsOf(s, 'part.handle')).toEqual([]);
    expect(itemsOf(s, 'part.runner')).toEqual([['itemSize.runnerPush', 2]]);
    expect(handles(s)).toBe(0);
  });

  it('поле зони перевизначає налаштування', () => {
    const s = cabinet([drawers(2, { handle: 'handle' }), drawers(1, { handle: 'push' })], 'none');
    expect(itemsOf(s, 'part.handle')).toEqual([['itemSize.handle', 2]]);
    expect(itemsOf(s, 'part.runner')).toEqual([
      ['itemSize.runner', 2],
      ['itemSize.runnerPush', 1],
    ]);
    expect(handles(s)).toBe(2);
  });

  it('пенал кухні: налаштування й поле зони; ручки дверей лишаються', () => {
    const tall = zone => ({
      ...kitchen([{ width: 600, type: 'tall', zones: [{ type: 'shelves', count: 1, height: 'auto' }, zone] }]),
      settings: { drawers: { runner: 'quadroV6', handle: 'push' } },
    });
    expect(handles(tall(drawers(2)))).toBe(1); // лише двері
    expect(handles(tall(drawers(2, { handle: 'handle' })))).toBe(3); // двері + 2 шухляди
    expect(itemsOf(tall(drawers(2)), 'part.runner')).toEqual([['itemSize.runnerPush', 2]]);
  });

  it('формат: поле зони зберігається, невідоме значення — помилка', () => {
    const ok = parseProject(cabinet([drawers(2, { handle: 'push' })], 'none'));
    expect(ok.ok && ok.project.sections[0].zones[1].handle).toBe('push');
    expect(ok.ok && ok.project.settings.drawers.handle).toBe('none');
    expect(parseProject(cabinet([drawers(2, { handle: 'knob' })])).ok).toBe(false);
    expect(parseProject(cabinet([drawers(2)], 'knob')).ok).toBe(false);
  });

  const walls = s =>
    projectReport(s)
      .P.panels.filter(p => p.key === 'part.drawerWallFront' || p.key === 'part.drawerSide')
      .map(p => [p.key, p.b]);
  const tops = s =>
    projectGeometry(s, getType(s.type).layout(s))
      .boxes.filter(b => b.key === 'part.drawerFront')
      .map(b => [b.y, b.y + b.h]);

  it('none — над кожним фасадом 32 мм, передня стінка на 36 мм нижча за верх фасаду', () => {
    const s = cabinet([drawers(2)], 'none');
    const [low, high] = tops(s);
    expect(high[0] - low[1]).toBeCloseTo(32);
    const L = getType(s.type).layout(s);
    expect(L.secs[0].zones[1].top - high[1]).toBeCloseTo(32);
    // фасад (400 - 32 - 32 - 3) / 2 = 166,5; боковини 166,5 - 40; передня: 166,5 - 36 - 15 (низ корпусу); у специфікації — цілі мм
    expect(walls(s)).toEqual([
      ['part.drawerSide', 127],
      ['part.drawerWallFront', 116],
    ]);
  });

  it('з ручками й push — зазори і стінки звичайні', () => {
    for (const handle of ['handle', 'push']) {
      const s = cabinet([drawers(2)], handle);
      const [low, high] = tops(s);
      expect(high[0] - low[1]).toBeCloseTo(3);
      // (400 - 3 - 3 - 3) / 2 = 195,5; обидві стінки 195,5 - 40
      expect(walls(s).map(w => w[1])).toEqual([156, 156]);
    }
  });

  it('none — накладні фасади й пенал кухні теж із просвітом 32 мм', () => {
    const over = cabinet([drawers(2, { overlay: true })], 'none');
    const [low, high] = tops(over);
    expect(high[0] - low[1]).toBeCloseTo(32);
    expect(getType(over.type).layout(over).secs[0].zones[1].top - high[1]).toBeCloseTo(32);

    const tall = {
      ...kitchen([{ width: 600, type: 'tall', zones: [{ type: 'empty', height: 'auto' }, drawers(2)] }]),
      settings: { drawers: { runner: 'quadroV6', handle: 'none' } },
    };
    const [a, b] = tops(tall);
    expect(b[0] - a[1]).toBeCloseTo(32);
    expect(getType('kitchen').layout(tall).modules[0].zones[1].top - b[1]).toBeCloseTo(32);
  });

  it('none — нижній модуль кухні: 32 мм під стільницею', () => {
    const s = {
      ...kitchen([{ width: 600, type: 'drawers', count: 3 }]),
      settings: { drawers: { runner: 'quadroV6', handle: 'none' } },
    };
    // корпус від 100 до 820; фасад (720 - 3 - 32 - 2 * 32) / 3 = 207
    expect(tops(s)).toEqual([
      [103, 310],
      [342, 549],
      [581, 788],
    ]);
  });
});
