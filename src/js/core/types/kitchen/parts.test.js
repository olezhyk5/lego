import { projectReport } from '../../export.js';
import { createProject } from '../../project-format.js';
import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { partsList, summary, describe as describeModules } from './parts.js';
import { kitchen as kitchenType } from './index.js';
import { modelGeometry } from './geometry.js';
import { annotations } from './annotations.js';
import {
  sideRunner,
  kitchenPreset,
  kitchen,
  expectGeometryMatchesParts,
  noEdges,
  plainPanels,
} from '../../test-fixtures.js';
import uk from '../../../i18n/locales/uk.js';

// Пресет «Кухня 1,8 м»: шухляди 600 (4), мийка 600, двері 600 (2). H 720, D 560, ніжки 100.
// Всередині модуля 600 - 2*18 = 564.
describe('нетипова товщина стільниці', () => {
  const s = kitchen([{ width: 600, type: 'doors', count: 1 }], { worktop: { front: 30, left: 0, right: 0, t: 28 } });
  const L = computeLayout(s);
  const P = partsList(s, L);

  it('є в плиті специфікації (типова 38 — без поля, див. пресет нижче)', () => {
    expect(noEdges(P.panels)).toContainEqual({ key: 'part.worktop', mat: 'worktop', a: 600, b: 590, q: 1, t: 28 }); // 560 + 30
  });

  it('геометрія збігається зі специфікацією', () => {
    expectGeometryMatchesParts(modelGeometry(s, L), P);
  });

  it('шапка показує задану товщину', () => {
    expect(summary(s, L)).toContainEqual({
      label: { key: 'export.worktop' },
      value: { key: 'export.worktopValue', params: { t: 28, front: 30, left: 0, right: 0 } },
    });
  });
});

describe('partsList — пресет «Кухня 1,8 м»', () => {
  const s = sideRunner(kitchenPreset('line180'));
  const L = computeLayout(s);
  const P = partsList(s, L);

  it('плити', () => {
    expect(plainPanels(P.panels)).toEqual([
      { key: 'part.side', mat: 'chipboard', a: 720, b: 560, q: 6 }, // по 2 на модуль
      { key: 'part.bottom', mat: 'chipboard', a: 564, b: 560, q: 3 },
      { key: 'part.rail', mat: 'chipboard', a: 564, b: 100, q: 6 }, // передня й задня царга
      { key: 'part.shelf', mat: 'chipboard', a: 564, b: 556, q: 1 }, // лише в модулі з дверима; 560 - 4 (втоплена)
      { key: 'part.drawerFront', mat: 'chipboard', a: 594, b: 176, q: 4 }, // (720 - 5*3) / 4 = 176,25
      { key: 'part.door', mat: 'chipboard', a: 296, b: 714, q: 4 }, // (600 - 6 - 3) / 2 = 295,5; 2 у мийці + 2
      // корпус шухляди: ширина 564 - 2*13 = 538, стінки 176,25 - 40 ≈ 136, глибина 560 - 50 = 510 → 500 (ряд)
      { key: 'part.drawerSide', mat: 'chipboard', a: 500, b: 136, q: 8 },
      { key: 'part.drawerWallFront', mat: 'chipboard', a: 502, b: 136, q: 4 }, // 538 - 2*18
      { key: 'part.drawerWall', mat: 'chipboard', a: 502, b: 136, q: 4 },
      { key: 'part.drawerBottom', mat: 'hardboard', a: 538, b: 500, q: 4 },
      { key: 'part.plinth', mat: 'chipboard', a: 1800, b: 99, q: 1 }, // ніжки 100 - 1 (зазор від підлоги)
      { key: 'part.worktop', mat: 'worktop', a: 1800, b: 590, q: 1 }, // 560 + 30
      { key: 'part.back', mat: 'hardboard', a: 716, b: 596, q: 3 }, // 720 - 4, 600 - 4
    ]);
  });

  it('фурнітура', () => {
    expect(P.items).toEqual([
      { key: 'part.runner', size: { key: 'itemSize.runner', params: { l: 500 } }, q: 4 }, // пара на шухляду
      { key: 'part.runnerScrew', size: { key: 'itemSize.runnerScrew' }, q: 40 }, // (3 + 2) × 2 × 4
      { key: 'part.drawerConfirmat', size: { key: 'itemSize.drawerConfirmat' }, q: 32 }, // стінки 136 ≤ 200: 4 кути × 2 × 4
      // дно 538 × 500: 2 × (538 + 500) / 100 = 20,76 → 21 на шухляду × 4
      { key: 'part.drawerBottomScrew', size: { key: 'itemSize.drawerBottomScrew' }, q: 84 },
      { key: 'part.drawerFrontScrew', size: { key: 'itemSize.drawerFrontScrew' }, q: 16 }, // 4 на фасад × 4
      // ручки й гвинти по 2 на ручку: шухляди — довші; двері — по 2 накладні петлі з планкою й 4 шурупами
      { key: 'part.handle', size: { key: 'itemSize.handle' }, q: 8 }, // 4 шухляди + 4 двері
      { key: 'part.handleScrew', size: { key: 'itemSize.handleScrewLong' }, q: 8 },
      { key: 'part.hinge', size: { key: 'itemSize.hingeOverlay' }, q: 8 },
      { key: 'part.hingePlate', size: { key: 'itemSize.hingePlate' }, q: 8 },
      { key: 'part.hingeScrew', size: { key: 'itemSize.hingeScrew' }, q: 32 },
      { key: 'part.handleScrew', size: { key: 'itemSize.handleScrew' }, q: 8 },
      { key: 'part.sink', size: { key: 'itemSize.sink', params: { w: 600 } }, q: 1 },
      { key: 'part.leg', size: { key: 'itemSize.leg', params: { h: 100 } }, q: 12 }, // модулі по 600: 2 ряди × 2 ніжки × 3 модулі
      { key: 'part.legScrew', size: { key: 'itemSize.legScrew' }, q: 48 }, // 4 × 12
      { key: 'part.plinthClip', size: { key: 'itemSize.plinthClip' }, q: 6 }, // передні ніжки
      { key: 'part.clipScrew', size: { key: 'itemSize.clipScrew' }, q: 12 }, // 2 на кліпсу
    ]);
  });

  it('шапка й ім’я файлу', () => {
    expect(summary(s, L)).toEqual([
      { label: { key: 'export.overall' }, value: '1800 × 858 × 590' }, // 100 + 720 + 38
      { label: { key: 'export.kitchenCarcass' }, value: '720 × 560' },
      { label: { key: 'export.legs' }, value: 100 },
      {
        label: { key: 'export.worktop' },
        value: { key: 'export.worktopValue', params: { t: 38, front: 30, left: 0, right: 0 } },
      },
    ]);
    expect(kitchenType.fileBase(s)).toBe('kukhnia-1800x858x590');
  });

  it('опис модулів', () => {
    expect(describeModules(s, L).map(d => d.children[0])).toEqual([
      { key: 'describe.moduleDrawers', params: { cnt: 4, front: 176 } },
      { key: 'describe.moduleSink', params: { cnt: 2 } },
      { key: 'describe.moduleDoors', params: { cnt: 2, w: 296, h: 714 } },
    ]);
  });
});

describe('посудомийка (пресети її не містять)', () => {
  const s = kitchen([
    { width: 600, type: 'open', count: 0 },
    { width: 450, type: 'dishwasher' },
  ]);
  const L = computeLayout(s);
  const P = partsList(s, L);

  it('плити: фасад 444 × 714 і додаткова боковина скраю; корпус — тільки у відкритого модуля', () => {
    expect(noEdges(P.panels)).toEqual([
      { key: 'part.side', mat: 'chipboard', a: 720, b: 560, q: 2 },
      { key: 'part.bottom', mat: 'chipboard', a: 564, b: 560, q: 1 }, // 600 - 2*18
      { key: 'part.rail', mat: 'chipboard', a: 564, b: 100, q: 2 },
      { key: 'part.side', mat: 'chipboard', a: 820, b: 560, q: 1 }, // від підлоги: 100 + 720
      { key: 'part.dishwasherFront', mat: 'chipboard', a: 444, b: 714, q: 1 }, // 450 - 2*3, 720 - 2*3
      { key: 'part.plinth', mat: 'chipboard', a: 1050, b: 99, q: 1 }, // 600 + 450, до боковини; 100 - 1
      { key: 'part.worktop', mat: 'worktop', a: 1068, b: 590, q: 1 }, // 600 + 450 + 18
      { key: 'part.back', mat: 'hardboard', a: 716, b: 596, q: 1 }, // 720 - 4, 600 - 4
    ]);
  });

  it('фурнітура: ручка й техніка без петель; ніжки лише під відкритим модулем', () => {
    expect(P.items).toEqual([
      { key: 'part.handle', size: { key: 'itemSize.handle' }, q: 1 },
      { key: 'part.handleScrew', size: { key: 'itemSize.handleScrew' }, q: 2 },
      { key: 'part.dishwasher', size: { key: 'itemSize.dishwasher', params: { w: 450 } }, q: 1 },
      { key: 'part.leg', size: { key: 'itemSize.leg', params: { h: 100 } }, q: 4 }, // 2 ряди × 2 ніжки
      { key: 'part.legScrew', size: { key: 'itemSize.legScrew' }, q: 16 }, // 4 × 4
      { key: 'part.plinthClip', size: { key: 'itemSize.plinthClip' }, q: 2 }, // передні ніжки
      { key: 'part.clipScrew', size: { key: 'itemSize.clipScrew' }, q: 4 }, // 2 на кліпсу
    ]);
  });

  it('опис і геометрія = специфікація', () => {
    expect(describeModules(s, L)[1].children).toEqual([
      { key: 'describe.moduleDishwasher', params: { w: 444, h: 714 } },
    ]);
    expectGeometryMatchesParts(modelGeometry(s, L), P);
  });

  it('ключі, що складаються динамічно, є в словнику', () => {
    expect(uk.moduleType.dishwasher).toBeTruthy();
    expect(annotations(s, L, { sel: 0 }).labels[1].lines[0].key).toBe('viewer.label.module.dishwasher');
    expect(uk.viewer.label.module.dishwasher).toBeTruthy();
  });
});

describe('partsList — умовні деталі', () => {
  it('без ніжок немає цокольної планки й ніжок', () => {
    const s = kitchen([{ width: 600, type: 'open', count: 0 }], { legs: 0 });
    const P = partsList(s, computeLayout(s));
    expect(P.panels.some(p => p.key === 'part.plinth')).toBe(false);
    expect(P.items).toEqual([]); // відкритий модуль без полиць: ні ручок, ні петель
  });

  it('широкий модуль — додатковий ряд ніжок', () => {
    const s = kitchen([
      { width: 600, type: 'open', count: 0 },
      { width: 900, type: 'open', count: 0 },
    ]);
    const leg = partsList(s, computeLayout(s)).items.find(i => i.key === 'part.leg');
    expect(leg.q).toBe(10); // 600: 2 ряди, 900: 3 ряди (900 - 120 > 700); по 2 ніжки в ряду
  });
});

describe('partsList — кромка кухні', () => {
  const s = kitchen([{ width: 600, type: 'doors', count: 2 }], { uppers: [{ width: 600, type: 'doors', count: 2 }] });
  const { panels } = partsList(s, computeLayout(s));
  const edged = p => Object.keys(p.edges).filter(k => p.edges[k]);

  it('нижні боковини під стільницею — лише спереду, цоколь — по торцях', () => {
    expect(edged(panels.find(p => p.key === 'part.side' && p.b === 560))).toEqual(['a1']);
    expect(edged(panels.find(p => p.key === 'part.plinth'))).toEqual(['b1', 'b2']);
  });

  it('боковини верхніх модулів — усе, крім заду', () => {
    expect(edged(panels.find(p => p.key === 'part.side' && p.b === 320))).toEqual(['a1', 'b1', 'b2']);
  });
});

describe('боковини сусідніх модулів кухні', () => {
  it('стики до боковин, що стоять впритул, — на конфірматах, до крайніх — на мініфіксах', () => {
    const open = { width: 600, type: 'open', count: 0 };
    const R = projectReport(createProject('kitchen', { H: 720, D: 560, legs: 100, modules: [open, { ...open }] }));
    const item = key => R.P.items.filter(i => i.key === key).reduce((n, i) => n + i.q, 0);
    // 4 стики «дно — боковина», по 2 кріплення на стик: два внутрішні — конфірмати, два крайні — мініфікси
    expect(item('part.confirmat')).toBe(4);
    expect(item('part.minifix')).toBe(4);
  });
});
