import { describe, it, expect } from 'vitest';
import { computeLayout } from './layout.js';
import { modelGeometry } from './geometry.js';
import { partsList, describe as describeSections } from './parts.js';
import { annotations } from './annotations.js';
import { enableTopZone, disableTopZone } from './top-zone.js';
import { project, presetProject, keys, expectGeometryMatchesParts } from '../../test-fixtures.js';

// W 1000, H 2000, цоколь 80: y0 = 98, низ кришки 1982. Зона 400 → полиця 1564…1582, секції 1564 - 98 = 1466.
const ROD = { width: 'auto', zones: [{ type: 'rod', height: 'auto' }] };
const SHELVES = { width: 'auto', zones: [{ type: 'shelves', count: 2, height: 'auto' }] };
const withZone = (dims = {}) => project([ROD, SHELVES], { topZone: { height: 400 }, ...dims });
const warnKeys = s => keys(computeLayout(s).warns);
const panels = (s, key) => partsList(s, computeLayout(s)).panels.filter(p => p.key === key);

describe('спільна верхня зона — розрахунок, специфікація, 3D', () => {
  it('зони секцій рахуються від низу суцільної полиці', () => {
    const L = computeLayout(withZone());
    expect(L.errs).toEqual([]);
    expect(L.topZone).toEqual({ h: 400, top: 1982, bottom: 1582, x: 18, w: 964 });
    L.secs.forEach(c => expect(c.zones[0]).toMatchObject({ top: 1564, bottom: 98, h: 1466 }));
  });

  it('перегородка коротша, полиця одна на всю ширину', () => {
    const s = withZone();
    expect(panels(s, 'part.divider')).toEqual([expect.objectContaining({ a: 1466, b: 600, q: 1 })]);
    expect(panels(s, 'part.topZoneShelf')).toEqual([expect.objectContaining({ a: 964, b: 596, q: 1 })]); // 600 - 4
  });

  it('під купе полиця втоплена разом з наповненням', () => {
    expect(panels(withZone({ doors: 'sliding' }), 'part.topZoneShelf')[0].b).toBe(496); // 600 - 100 - 4
  });

  it('геометрія збігається зі специфікацією', () => {
    for (const s of [withZone(), withZone({ doors: 'sliding', top: { mount: 'over', double: true } })]) {
      const L = computeLayout(s);
      expectGeometryMatchesParts(modelGeometry(s, L), partsList(s, L));
    }
    const s = withZone();
    const { boxes } = modelGeometry(s, computeLayout(s));
    const shelf = boxes.find(b => b.key === 'part.topZoneShelf');
    expect(shelf).toMatchObject({ x: 18, y: 1564, z: 0, w: 964, h: 18, d: 596 });
    expect(boxes.find(b => b.key === 'part.divider')).toMatchObject({ y: 98, h: 1466 });
  });

  it('опис, підпис і підсвітка секції до полиці', () => {
    const s = withZone();
    const L = computeLayout(s);
    const rows = describeSections(s, L);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({ key: 'describe.topZone', params: { w: 964, h: 400 } });
    const A = annotations(s, L, { sel: 0 });
    expect(A.labels.at(-1)).toMatchObject({ lines: ['400'], pos: [500, 1782, 625] }); // (1982 + 1582) / 2
    expect(A.highlight).toMatchObject({ y: 98, h: 1466 });
  });
});

describe('спільна верхня зона — перевірки', () => {
  it('висота від 200 до 600', () => {
    const at = height => warnKeys(withZone({ topZone: { height } }));
    expect(at(200)).not.toContain('check.topZoneLow');
    expect(at(199)).toContain('check.topZoneLow');
    expect(at(600)).not.toContain('check.topZoneHigh');
    expect(at(601)).toContain('check.topZoneHigh');
  });

  it('прогин кришки: до 1000 мм, потовщеної — до 1500', () => {
    expect(warnKeys(withZone({ W: 1036 }))).not.toContain('check.topZoneSag'); // 1036 - 36 = 1000
    expect(warnKeys(withZone({ W: 1037 }))).toContain('check.topZoneSag');
    const double = { top: { mount: 'between', double: true } };
    expect(warnKeys(withZone({ W: 1536, ...double }))).not.toContain('check.topZoneSag');
    expect(warnKeys(withZone({ W: 1537, ...double }))).toContain('check.topZoneSag');
  });

  it('з однією секцією про прогин каже лише check.wideSection', () => {
    const warns = warnKeys(project([SHELVES], { W: 1200, topZone: { height: 400 } }));
    expect(warns).toContain('check.wideSection');
    expect(warns).not.toContain('check.topZoneSag');
  });

  it('зависока зона не лишає місця секціям → помилка', () => {
    expect(keys(computeLayout(withZone({ topZone: { height: 1900 } })).errs)).toContain('check.heightsOverflow');
  });
});

describe('enableTopZone / disableTopZone', () => {
  const enable = s => {
    enableTopZone(s, computeLayout(s));
    return s;
  };
  const types = s => s.sections.map(c => c.zones.map(z => z.type));

  it('порожні верхні зони переходять у спільну, решта секцій лише нижчає', () => {
    const s = enable(presetProject('wardrobe')); // порожні 400 у секціях 1 і 3
    expect(s.topZone).toEqual({ height: 400 });
    expect(types(s)).toEqual([['rod', 'rod'], ['shelves', 'drawers'], ['rod']]);
    expect(computeLayout(s).errs).toEqual([]);
  });

  it('різні висоти → найбільша; фіксовані висоти, що не сходяться, стають «авто»', () => {
    // на дві зони секції: 1884 - 18 = 1866
    const sec = h => ({
      width: 'auto',
      zones: [
        { type: 'empty', height: h },
        { type: 'rod', height: 1866 - h },
      ],
    });
    const s = enable(project([sec(300), sec(400)]));
    expect(s.topZone).toEqual({ height: 400 });
    expect(s.sections.map(c => c.zones)).toEqual([
      [{ type: 'rod', height: 'auto' }],
      [{ type: 'rod', height: 1466 }], // 1866 - 400 — як і було
    ]);
    expect(computeLayout(s).errs).toEqual([]);
  });

  it('єдину або високу порожню зону не забирає, висота за замовчуванням 400', () => {
    const single = { width: 'auto', zones: [{ type: 'empty', height: 'auto' }] };
    const high = {
      width: 'auto',
      zones: [
        { type: 'empty', height: 'auto' },
        { type: 'drawers', count: 2, height: 400 },
      ],
    };
    const s = enable(project([single, high]));
    expect(s.topZone).toEqual({ height: 400 });
    expect(types(s)).toEqual([['empty'], ['empty', 'drawers']]);
  });

  it('вимкнення переносить двері спільної зони в порожні зони секцій', () => {
    const s = withZone();
    s.topZone.door = 'own';
    disableTopZone(s);
    expect(s.sections.map(c => c.zones[0])).toEqual(Array(2).fill({ type: 'empty', height: 400, door: 'own' }));
  });

  it('вимкнення повертає порожні зони', () => {
    const s = presetProject('wardrobe2'); // порожні 350 в обох секціях
    const before = structuredClone(s);
    disableTopZone(enable(s));
    expect(s).toEqual(before);
  });
});
