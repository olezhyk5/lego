import { describe, it, expect } from 'vitest';
import { openingOf } from './common/opening.js';
import { getType, typeIds } from './registry.js';
import { presetIds, presetProject, DEFAULT_PRESET } from './presets.js';
import { projectReport, projectGeometry } from './export.js';
import { keys } from './test-fixtures.js';
import { MATERIALS } from '../config/materials.js';

// Кожен пресет кожного типу, ще й з розпашними дверима там, де вони є
const variants = typeIds().flatMap(type =>
  presetIds(type).flatMap(id => {
    const base = presetProject(id);
    const list = [[id, base]];
    if (type === 'wardrobe') list.push([`${id} з дверима`, { ...base, doors: 'hinged' }]);
    return list;
  }),
);
const withPush = s => ({ ...s, settings: { opening: { type: 'push' } } });
const count = (R, key) => R.P.items.filter(i => i.key === key).reduce((n, i) => n + i.q, 0);
const holes = R => R.P.panels.flatMap(p => (p.holes ?? []).map(h => ({ ...h, key: p.key, q: p.q })));
const handleHoles = R => holes(R).filter(h => h.use === 'handle');

// Отвори в пластях не перетинаються — те саме правило, що в registry.test.js
function expectNoClashes(R) {
  R.P.panels.forEach(p => {
    const t = p.t ?? MATERIALS[p.mat].t;
    const face = (p.holes ?? []).filter(h => h.side === 'f1' || h.side === 'f2');
    face.forEach((a, i) =>
      face.slice(i + 1).forEach(b => {
        if (a.side !== b.side && a.depth + b.depth < t) return;
        const gap = Math.hypot(a.x - b.x, a.y - b.y) - (a.d + b.d) / 2;
        expect(gap, `${p.key} ${JSON.stringify([a, b])}`).toBeGreaterThan(0);
      }),
    );
  });
}

describe('спосіб відкривання', () => {
  it('немає поля → ручки', () => {
    expect(openingOf(presetProject('wardrobe.komod'))).toBe('handle');
  });

  describe.each(variants)('%s', (name, s) => {
    it('з ручками: по 2 гвинти й 2 отвори на ручку (з шухлядою — ще 2 у стінці корпусу)', () => {
      const R = projectReport(s);
      const handles = count(R, 'part.handle');
      expect(count(R, 'part.handleScrew')).toBe(2 * handles);
      const total = handleHoles(R).reduce((n, h) => n + h.q, 0);
      const long = R.P.items.filter(i => i.size?.key === 'itemSize.handleScrewLong').reduce((n, i) => n + i.q, 0);
      expect(total).toBe(2 * handles + long);
      expectNoClashes(R);
    });

    it('push-to-open: без отворів під ручки; ручки лишаються тільки в техніки', () => {
      const p = withPush(s);
      const R = projectReport(p);
      const appliances = getType(p.type)
        .geometry(p, getType(p.type).layout(p))
        .boxes.filter(b => ['part.dishwasherFront', 'part.fridgeFront', 'part.freezerFront'].includes(b.key)).length;
      expect(count(R, 'part.handle')).toBe(appliances);
      const fronts = R.P.panels.filter(x => x.key === 'part.drawerFront').reduce((n, x) => n + x.q, 0);
      expect(count(R, 'part.drawerPush')).toBe(fronts);
      expect(handleHoles(R).reduce((n, h) => n + h.q, 0)).toBe(2 * appliances);
      expectNoClashes(R);
    });
  });
});

describe('push-to-open — двері', () => {
  const s = { ...presetProject(DEFAULT_PRESET), doors: 'hinged' };
  const R = projectReport(withPush(s));

  it('петлі без пружини й по штовхачу на двері', () => {
    const doors = R.P.panels.filter(p => p.key === 'part.door').reduce((n, p) => n + p.q, 0);
    expect(count(R, 'part.pushLatch')).toBe(doors);
    expect(count(R, 'part.hinge')).toBeGreaterThan(0);
    R.P.items.filter(i => i.key === 'part.hinge').forEach(i => expect(i.size.key).toMatch(/Push$/));
  });

  it('у моделі немає ручок', () => {
    const G = projectGeometry(withPush(s), R.L);
    expect(keys(G.boxes)).not.toContain('part.handle');
  });
});
