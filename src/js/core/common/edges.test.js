import { describe, it, expect } from 'vitest';
import { EDGES, MATERIALS } from '../../config/materials.js';
import uk from '../../i18n/locales/uk.js';
import { defaultEdges, cutSize, edgeRuns, edgeTotals, applyEdgeSettings, edgeOfThickness } from './edges.js';
import { partsBuilder } from './parts-builder.js';

const ALL = { a1: 'pvc1', a2: 'pvc1', b1: 'pvc1', b2: 'pvc1' };
const NONE = { a1: null, a2: null, b1: null, b2: null };

describe('defaultEdges', () => {
  it('фасади — з усіх боків', () => {
    ['part.drawerFront', 'part.door', 'part.filler'].forEach(k => expect(defaultEdges(k, 'chipboard'), k).toEqual(ALL));
  });
  it('наповнення, дно й кришка між боковинами — лише спереду', () => {
    const keys = ['top', 'bottom', 'divider', 'topZoneShelf', 'zoneShelf', 'shelf', 'rail', 'drawerWall'];
    keys.forEach(k => expect(defaultEdges(`part.${k}`, 'chipboard'), k).toEqual({ ...NONE, a1: 'pvc1' }));
  });
  it('боковина шухляди — верхній (a1) і задній (b2) торці: задній видно, коли шухляду знято', () =>
    expect(defaultEdges('part.drawerSide', 'chipboard')).toEqual({ ...NONE, a1: 'pvc1', b2: 'pvc1' }));
  it('цоколь — без кромки', () => expect(defaultEdges('part.plinth', 'chipboard')).toEqual(NONE));
  it('боковина — без заднього (a2) і нижнього (b2) торців', () =>
    expect(defaultEdges('part.side', 'chipboard')).toEqual({ ...ALL, a2: null, b2: null }));
  it('ДВП і стільниця — без кромки', () => {
    expect(defaultEdges('part.back', 'hardboard')).toEqual(NONE);
    expect(defaultEdges('part.worktop', 'worktop')).toEqual(NONE);
  });
  it('кромка матеріалу відома, назва є в словнику', () => {
    Object.values(MATERIALS).forEach(m => m.edge && expect(Object.hasOwn(EDGES, m.edge)).toBe(true));
    Object.keys(EDGES).forEach(e => expect(uk.edge[e], e).toBeTypeOf('string'));
  });
});

describe('cutSize', () => {
  it('усі торці: мінус 1 мм з кожного боку', () =>
    expect(cutSize({ a: 568, b: 380, edges: ALL })).toEqual({ a: 566, b: 378 }));
  it('боковина: a — мінус b1 і b2, b — мінус лише a1', () =>
    expect(cutSize({ a: 700, b: 400, edges: { ...ALL, a2: null } })).toEqual({ a: 698, b: 399 }));
  it('без кромки — розмір не змінюється', () =>
    expect(cutSize({ a: 698, b: 596, edges: NONE })).toEqual({ a: 698, b: 596 }));
});

describe('edgeRuns', () => {
  it('однакові торці зливаються', () =>
    expect(edgeRuns({ a: 700, b: 400, edges: { ...ALL, a2: null } })).toEqual([
      { edge: 'pvc1', n: 1, l: 700 },
      { edge: 'pvc1', n: 2, l: 400 },
    ]));
  it('без кромки — порожньо', () => expect(edgeRuns({ a: 1, b: 1, edges: NONE })).toEqual([]));
});

describe('partsBuilder і кромка', () => {
  it('кожна плита має кромку за замовчуванням; різна кромка — різні рядки', () => {
    const P = partsBuilder();
    P.panel('part.shelf', 500, 300, 1);
    P.panel('part.shelf', 500, 300, 1);
    P.edgedPanel('part.shelf', 500, 300, 1, []);
    expect(P.result().panels).toEqual([
      { key: 'part.shelf', mat: 'chipboard', a: 500, b: 300, q: 2, edges: { ...NONE, a1: 'pvc1' } },
      { key: 'part.shelf', mat: 'chipboard', a: 500, b: 300, q: 1, edges: NONE },
    ]);
  });
});

describe('edgeTotals', () => {
  // боковина 700 × 400 ×2 без заднього торця: 2 × (700 + 2 × 400) = 3000; полиця 500 × 300 ×3: 3 × 1600 = 4800
  // → 7800 мм = 7,8 м
  it('сума погонних метрів за типами, ×q', () =>
    expect(
      edgeTotals([
        { key: 'part.side', mat: 'chipboard', a: 700, b: 400, q: 2, edges: { ...ALL, a2: null } },
        { key: 'part.shelf', mat: 'chipboard', a: 500, b: 300, q: 3, edges: ALL },
      ]),
    ).toEqual([{ edge: 'pvc1', length: 7.8 }]));
  it('без кромки — порожньо', () =>
    expect(edgeTotals([{ key: 'part.back', mat: 'hardboard', a: 1, b: 1, q: 1, edges: NONE }])).toEqual([]));
});

describe('applyEdgeSettings', () => {
  const FRONT = { ...NONE, a1: 'pvc1' };
  const shelf = { key: 'part.shelf', mat: 'chipboard', a: 600, b: 400, q: 2, edges: FRONT };
  const back = { key: 'part.back', mat: 'hardboard', a: 1000, b: 600, q: 1, edges: NONE };

  it('товщина → ключ кромки; 0 — без кромки', () => {
    expect(edgeOfThickness(1)).toBe('pvc1');
    expect(edgeOfThickness(0.4)).toBe('pvc04');
    expect(edgeOfThickness(0)).toBe(null);
  });
  it('за замовчуванням (1 / 0) специфікація не змінюється', () =>
    expect(applyEdgeSettings([shelf, back], { visible: 1, hidden: 0 })).toEqual([shelf, back]));
  it('невидимі торці ДСП — тонкою кромкою, ДВП — без змін', () =>
    expect(applyEdgeSettings([shelf, back], { visible: 1, hidden: 0.4 })).toEqual([
      { ...shelf, edges: { a1: 'pvc1', a2: 'pvc04', b1: 'pvc04', b2: 'pvc04' } },
      back,
    ]));
  it('інша товщина видимих; 0 — без кромки взагалі', () => {
    expect(applyEdgeSettings([shelf], { visible: 0.8, hidden: 0 })[0].edges).toEqual({ ...NONE, a1: 'pvc08' });
    expect(applyEdgeSettings([shelf], { visible: 0, hidden: 0 })[0].edges).toEqual(NONE);
  });
  it("плити, що стали однаковими, об'єднуються", () => {
    const door = { ...shelf, key: 'part.shelf', q: 1, edges: ALL };
    expect(applyEdgeSettings([shelf, door], { visible: 1, hidden: 1 })).toEqual([{ ...shelf, q: 3, edges: ALL }]);
  });
  it('метраж за типами кромки', () =>
    // 2 полиці 600 × 400: спереду 2 × 600 = 1,2 м ПВХ 1; решта 2 × (600 + 400 + 400) = 2,8 м ПВХ 0,4
    expect(edgeTotals(applyEdgeSettings([shelf], { visible: 1, hidden: 0.4 }))).toEqual([
      { edge: 'pvc1', length: 1.2 },
      { edge: 'pvc04', length: 2.8 },
    ]));
});
