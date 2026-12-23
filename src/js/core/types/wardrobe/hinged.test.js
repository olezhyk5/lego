import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList } from './parts.js';
import { preset, PLINTH, expectGeometryMatchesParts } from '../../test-fixtures.js';

// Пресет «Шафа 3 секції» на цоколі: W 1800, D 600. Видимі боковини й кришка: фасад 18 + зазор 3 = 21,
// тож наповнення й дно мають глибину 600 - 21 = 579.
const framed = (over = {}) => preset('wardrobe', { ...PLINTH, doors: 'hinged', hingedStyle: 'visible', ...over });
const build = s => {
  const L = computeLayout(s);
  return { L, P: partsList(s, L), G: modelGeometry(s, L) };
};
const panel = (P, key) => P.panels.find(p => p.key === key);
const boxes = (G, key) => G.boxes.filter(b => b.key === key);

describe('розпашні двері з видимими боковинами і кришкою', () => {
  const { L, P, G } = build(framed());

  it('дно, перегородки й полиці втоплені на 21 мм', () => {
    expect(L.inD).toBe(579);
    expect(panel(P, 'part.bottom').b).toBe(579);
    expect(panel(P, 'part.divider').b).toBe(579);
    expect(panel(P, 'part.zoneShelf').b).toBe(575); // 579 - 4
    expect(boxes(G, 'part.bottom')[0].d).toBe(579);
    expect(boxes(G, 'part.divider')[0].d).toBe(579);
  });

  it('боковини й кришка — на всю глибину', () => {
    expect(panel(P, 'part.side').b).toBe(600);
    expect(panel(P, 'part.top').b).toBe(600);
    expect(boxes(G, 'part.side')[0].d).toBe(600);
    expect(boxes(G, 'part.top')[0].d).toBe(600);
  });

  it('фасади шухляд — врівень із передом боковин, корпус шухляди як без дверей', () => {
    const open = build(preset('wardrobe', PLINTH));
    for (const front of boxes(G, 'part.drawerFront')) expect(front.z).toBe(582); // 600 - 18
    expect(panel(P, 'part.drawerSide')).toEqual(panel(open.P, 'part.drawerSide'));
  });

  it('модель збігається зі специфікацією', () => expectGeometryMatchesParts(G, P));

  it.each([
    ['приховані', framed({ hingedStyle: 'hidden' })],
    ['типові (без поля)', framed({ hingedStyle: undefined })],
    ['інший тип дверей', framed({ doors: 'none' })],
  ])('%s — без втоплення', (_, s) => {
    const r = build(s);
    expect(r.L.inD).toBe(600);
    expect(panel(r.P, 'part.bottom').b).toBe(600);
  });
});
