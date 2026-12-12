import { describe, it, expect } from 'vitest';
import uk from '../../i18n/locales/uk.js';
import en from '../../i18n/locales/en.js';
import { LOOKS } from '../../config/constants.js';
import { BACK_COLORS, applyBackParts, applyBackGeometry } from './back.js';
import { partsBuilder } from './parts-builder.js';
import { msg } from './msg.js';

const ON = { enabled: true, color: 'white' };
const OFF = { enabled: false, color: 'white' };

// Корпус 1000 × 2000 × 600: боковини, полиця, цоколь, стінка шухляди, задня стінка зі шурупами
function sample() {
  const P = partsBuilder();
  P.panel('part.side', 2000, 600, 2);
  P.panel('part.shelf', 964, 580, 3);
  P.panel('part.plinth', 964, 80, 1);
  P.panel('part.drawerSide', 450, 150, 2);
  P.panel('part.back', 1916, 996, 1, 'hardboard');
  P.panel('part.drawerZoneBack', 600, 964, 1);
  P.item('part.backScrew', msg('itemSize.backScrew'), 47);
  return P.result();
}
const find = (P, key) => P.panels.find(p => p.key === key);

describe('applyBackParts', () => {
  it('є стінка → у задньої стінки колір, решта без змін', () => {
    const P = applyBackParts(sample(), { enabled: true, color: 'carcass' });
    expect(find(P, 'part.back')).toMatchObject({ mat: 'hardboard', color: 'carcass' });
    expect(P.panels.filter(p => 'color' in p)).toHaveLength(1);
    expect(P.items).toEqual(sample().items);
  });

  it('є стінка → без плити за шухлядами', () =>
    expect(find(applyBackParts(sample(), ON), 'part.drawerZoneBack')).toBeUndefined());

  it('немає стінки → ні ДВП, ні шурупів, але з плитою за шухлядами без кромки', () => {
    const P = applyBackParts(sample(), OFF);
    expect(find(P, 'part.back')).toBeUndefined();
    expect(find(P, 'part.drawerZoneBack')).toEqual(find(sample(), 'part.drawerZoneBack'));
    expect(P.items.find(i => i.key === 'part.backScrew')).toBeUndefined();
  });

  it('немає стінки → задній торець (a2) корпусу й полиць кромкується, цоколь і шухляди — ні', () => {
    const before = sample();
    const P = applyBackParts(before, OFF);
    expect(find(P, 'part.side').edges).toEqual({ ...find(before, 'part.side').edges, a2: 'pvc1' });
    expect(find(P, 'part.shelf').edges).toEqual({ ...find(before, 'part.shelf').edges, a2: 'pvc1' });
    expect(find(P, 'part.plinth').edges).toEqual(find(before, 'part.plinth').edges);
    expect(find(P, 'part.drawerSide').edges).toEqual(find(before, 'part.drawerSide').edges);
  });

  it('вхід не змінюється', () => {
    const P = sample();
    applyBackParts(P, OFF);
    expect(P).toEqual(sample());
  });
});

describe('applyBackGeometry', () => {
  const G = {
    boxes: [
      { key: 'part.side', kind: 'panel', look: 'wood' },
      { key: 'part.back', kind: 'panel', look: 'back' },
      { key: 'part.drawerZoneBack', kind: 'panel', look: 'wood' },
    ],
    rods: [],
  };
  it('колір → роль 3D: білий — backWhite, у колір корпусу — як корпус (wood)', () => {
    expect(applyBackGeometry(G, ON).boxes.map(b => b.key)).toEqual(['part.side', 'part.back']);
    expect(applyBackGeometry(G, ON).boxes[1].look).toBe('backWhite');
    expect(applyBackGeometry(G, { enabled: true, color: 'carcass' }).boxes[1].look).toBe('wood');
  });
  it('немає стінки → без її боксу, плита за шухлядами лишається', () =>
    expect(applyBackGeometry(G, OFF).boxes.map(b => b.key)).toEqual(['part.side', 'part.drawerZoneBack']));
  it('ролі — з LOOKS', () => expect(LOOKS).toContain('backWhite'));
});

it('назви кольорів є в словниках (ключі color.<id> складаються динамічно)', () => {
  BACK_COLORS.forEach(c => {
    expect(uk.color[c], c).toBeTypeOf('string');
    expect(en.color[c], c).toBeTypeOf('string');
  });
});
