import { describe, it, expect } from 'vitest';
import { getType } from '../../registry.js';
import { projectReport } from '../../export.js';
import { project, expectGeometryMatchesParts } from '../../test-fixtures.js';

// Шухляди за дверима: вкладні фасади й поле door у зони шухляд.
// W 600, D 600, приховані боковини: проріз 600 - 2*18 = 564, x = 18, наповнення 600 - 21 = 579.
const build = s => {
  const type = getType('wardrobe');
  const L = type.layout(s);
  return { L, P: type.parts(s, L), G: type.geometry(s, L) };
};
const drawers = (extra = {}) => ({ type: 'drawers', count: 2, height: 400, door: 'own', ...extra });
// двері лише на шухлядах: петлі — у зоні шухляд
const own = (dims = {}, extra = {}, section = {}) =>
  project([{ width: 'auto', ...section, zones: [{ type: 'empty', height: 'auto' }, drawers(extra)] }], {
    W: 600,
    ...dims,
  });
// одні двері на три зони: шухляди посередині, на висоті 916…1216, петлі (182, 754, 1326, 1898) поза ними
const joined = () =>
  project(
    [
      {
        width: 'auto',
        zones: [
          { type: 'empty', height: 'auto', door: 'own' },
          drawers({ height: 300, door: 'up' }),
          { type: 'empty', height: 800, door: 'up' },
        ],
      },
    ],
    { W: 600 },
  );
const boxes = (G, key) => G.boxes.filter(b => b.key === key);
const panel = (P, key) => P.panels.find(p => p.key === key);

describe('шухляди за дверима', () => {
  it('петлі в зоні шухляд: стінка за 50 мм від боковини з боку петель, відступ шухляди 68', () => {
    const { L, P, G } = build(own());
    expect(L.doors).toHaveLength(1);
    // стінка 18 мм, її зовнішня грань за 50 мм від боковини: 18 + 50 = 68
    expect(boxes(G, 'part.drawerSpacer')).toEqual([expect.objectContaining({ x: 68, y: 98, w: 18, h: 400 })]);
    expect(panel(P, 'part.drawerSpacer')).toMatchObject({ a: 400, b: 528, q: 1 }); // 579 - (18 + 15) - 18
    // фасад накладений на стінку: від її зовнішньої грані (18 + 50) + 3 до боковини 582 - 3
    for (const f of boxes(G, 'part.drawerFront')) expect(f).toMatchObject({ x: 71, w: 508 });
    expectGeometryMatchesParts(G, P);
  });

  it('петлі праворуч — стінка праворуч', () => {
    const { G } = build(own({}, {}, { hinge: 'right' }));
    // правий край прорізу 582, 582 - 68 = 514
    expect(boxes(G, 'part.drawerSpacer')[0].x).toBe(514);
    expect(boxes(G, 'part.drawerFront')[0]).toMatchObject({ x: 21, w: 508 });
  });

  it('двоє дверей — стінки з обох боків', () => {
    const { P, G } = build(own({ W: 1000 }));
    expect(panel(P, 'part.drawerSpacer').q).toBe(2);
    // 964 - 2*50 - 2*3 = 858
    expect(boxes(G, 'part.drawerFront')[0].w).toBe(858);
  });

  it('без петель у зоні шухляд — стінка 18 мм впритул до боковини', () => {
    const { L, G } = build(joined());
    expect(L.doors).toHaveLength(1);
    expect(boxes(G, 'part.drawerSpacer')).toEqual([expect.objectContaining({ x: 18, y: 916, h: 300 })]);
    expect(boxes(G, 'part.drawerFront')[0]).toMatchObject({ x: 21, w: 558 }); // стінка під фасадом: 564 - 6
  });

  it.each([
    ['приховані боковини', {}],
    ['видимі боковини', { hingedStyle: 'visible' }],
  ])('%s: фасад шухляди втоплений на ручку 18 + 15 мм, стінка — за ним', (_, extra) => {
    const { G } = build({ ...own(), ...extra });
    // наповнення 579, втоплення 18 + 15 = 33: передня площина фасаду 546, фасад 528…546, стінка до 528
    const f = boxes(G, 'part.drawerFront')[0];
    expect(f.z + f.d).toBe(546);
    expect(boxes(G, 'part.drawerSpacer')[0].d).toBe(528);
    const h = boxes(G, 'part.handle').find(b => b.w > b.h);
    expect(h.z + h.d).toBeLessThanOrEqual(579);
  });

  it.each(['none', 'push'])('без ручки (%s) фасад втоплений на 25 мм', handle => {
    const { G } = build(own({}, { handle }));
    const f = boxes(G, 'part.drawerFront')[0];
    expect(f.z + f.d).toBe(554); // 579 - 25
    expect(boxes(G, 'part.drawerSpacer')[0].d).toBe(536); // 554 - 18
  });

  it.each([
    ['накладні фасади', own({}, { overlay: true })],
    ['без поля door', own({}, { door: undefined })],
    ['двері на весь виріб', { ...own(), doors: 'hinged' }],
    ['купе', { ...own(), doors: 'sliding' }],
  ])('%s — стінки немає', (_, s) => {
    const { P, G } = build(s);
    expect(panel(P, 'part.drawerSpacer')).toBeUndefined();
    expectGeometryMatchesParts(G, P);
  });

  it('без задньої стінки плита за шухлядами — між стінкою й боковиною', () => {
    const s = { ...own(), settings: { back: { enabled: false, color: 'white' } } };
    const { P } = projectReport(s);
    expect(panel(P, 'part.drawerZoneBack')).toMatchObject({ a: 400, b: 496 });
  });

  it('стінка кріпиться на стиках, як перегородка', () => {
    const { P } = projectReport(own());
    const walls = P.panels.filter(p => p.key === 'part.drawerSpacer');
    expect(walls[0].holes?.length).toBeGreaterThan(0);
  });
});
