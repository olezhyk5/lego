import { describe, it, expect } from 'vitest';
import {
  drawerWarnings,
  drawerDepth,
  drawerBox,
  drawerConfirmatCount,
  addDrawerParts,
  addDrawerGeometry,
} from './drawers.js';
import { geometryBuilder } from './geometry-builder.js';
import { partsBuilder } from './parts-builder.js';
import { plainPanels } from '../test-fixtures.js';

const name = { key: 'zone.name', params: { n: 1, z: 1 } };
const keysOf = p => drawerWarnings({ name, ...p }).map(m => m.key);

describe('drawerDepth — довжина напрямної зі стандартного ряду', () => {
  it.each([
    [600, 550], // 600 - 50
    [560, 500], // 510 → вниз до кратного 50
    [300, 250], // найкоротша напрямна
    [299, 200], // 249 → уже коротше за ряд, про це попереджає drawerWarnings
    [900, 550], // довших за 550 немає
    [40, 0], // від'ємна глибина не виходить
  ])('D %d → %d', (D, depth) => expect(drawerDepth(D)).toBe(depth));
});

describe('drawerConfirmatCount — конфірмати корпусу шухляди', () => {
  it.each([
    [156, 8], // 4 кути × 2
    [200, 8], // рівно 200 — ще по 2
    [201, 12], // вище за 200 — 4 кути × 3
    [14, 4], // дуже низька стінка — по одному на кут (drawer-holes.test.js, confirmatLevels)
  ])('стінки %d мм → %d', (h, n) => expect(drawerConfirmatCount({ h })).toBe(n));
});

describe('корпус шухляди', () => {
  // проріз 600, фасад 196, D 600
  const box = drawerBox(600, 196, 600);

  it('розміри: ширина 600 - 2*13, стінки 196 - 40, глибина 600 - 50', () => {
    expect(box).toEqual({ w: 574, h: 156, depth: 550 });
  });

  it('вузький проріз: ширина не менша за дві боковини, стінки не від’ємні', () => {
    expect(drawerBox(30, 20, 600)).toEqual({ w: 36, h: 0, depth: 550 });
  });

  it('специфікація: дві боковини, передня й задня стінки, дно з ДВП, пара напрямних, конфірмати й шурупи дна й фасаду на шухляду', () => {
    const P = partsBuilder();
    addDrawerParts(P, box, 3);
    expect({ ...P.result(), panels: plainPanels(P.result().panels) }).toEqual({
      panels: [
        { key: 'part.drawerSide', mat: 'chipboard', a: 550, b: 156, q: 6 },
        // 574 - 2*18; передня окремо від задньої: у неї ще отвори під шурупи фасаду
        { key: 'part.drawerWallFront', mat: 'chipboard', a: 538, b: 156, q: 3 },
        { key: 'part.drawerWall', mat: 'chipboard', a: 538, b: 156, q: 3 },
        { key: 'part.drawerBottom', mat: 'hardboard', a: 574, b: 550, q: 3 },
      ],
      items: [
        { key: 'part.runner', size: { key: 'itemSize.runner', params: { l: 550 } }, q: 3 },
        { key: 'part.drawerConfirmat', size: { key: 'itemSize.drawerConfirmat' }, q: 24 }, // h 156 ≤ 200: 4 кути × 2 × 3
        // 2 × (574 + 550) / 100 = 22,48 → 23 на шухляду × 3
        { key: 'part.drawerBottomScrew', size: { key: 'itemSize.drawerBottomScrew' }, q: 69 },
        { key: 'part.drawerFrontScrew', size: { key: 'itemSize.drawerFrontScrew' }, q: 12 }, // 4 по кутах × 3
      ],
    });
  });

  it('геометрія: корпус у прорізі, за фасадом, напрямні з трьох частин у зазорах', () => {
    const G = geometryBuilder();
    addDrawerGeometry(G, box, 600, 99, 584, () => G.panel('part.drawerFront', 'front', 603, 99, 584, 594, 196, 18));
    const at = ({ key, x, y, z, w, h, d, move }) => ({ key, x, y, z, w, h, d, move });
    const { boxes, moves } = G.result();
    // left = 600 + 13; z = 584 - 550; дно на 99 + 10; стінки на 109 + 3 (ДВП), висотою 156
    // напрямні по центру стінок: y = 112 + (156 - висота) / 2; справа дзеркально від боковини 613 + 574 + 13 = 1200
    expect(boxes.map(at)).toEqual([
      { key: 'part.drawerFront', x: 603, y: 99, z: 584, w: 594, h: 196, d: 18, move: 0 },
      { key: 'part.drawerBottom', x: 613, y: 109, z: 34, w: 574, h: 3, d: 550, move: 0 },
      { key: 'part.drawerSide', x: 613, y: 112, z: 34, w: 18, h: 156, d: 550, move: 0 },
      { key: 'part.drawerSide', x: 1169, y: 112, z: 34, w: 18, h: 156, d: 550, move: 0 }, // 613 + 574 - 18
      { key: 'part.drawerWall', x: 631, y: 112, z: 34, w: 538, h: 156, d: 18, move: 0 }, // 613 + 18
      { key: 'part.drawerWallFront', x: 631, y: 112, z: 566, w: 538, h: 156, d: 18, move: 0 }, // 584 - 18
      // вузька частина 4 × 31 біля боковини шухляди: 613 - 4 і 1187; y = 112 + (156 - 31) / 2
      { key: 'part.runner', x: 609, y: 174.5, z: 34, w: 4, h: 31, d: 550, move: 0 },
      { key: 'part.runner', x: 1187, y: 174.5, z: 34, w: 4, h: 31, d: 550, move: 0 },
      // середня 4 × 38 — за широкою: 600 + 5 і 1200 - 5 - 4; y = 112 + (156 - 38) / 2
      { key: 'part.runner', x: 605, y: 171, z: 34, w: 4, h: 38, d: 550, move: 1 },
      { key: 'part.runner', x: 1191, y: 171, z: 34, w: 4, h: 38, d: 550, move: 1 },
      // широка 5 × 45 — на боковині корпусу, нерухома: 600 і 1200 - 5; y = 112 + (156 - 45) / 2
      { key: 'part.runner', x: 600, y: 167.5, z: 34, w: 5, h: 45, d: 550, move: undefined },
      { key: 'part.runner', x: 1195, y: 167.5, z: 34, w: 5, h: 45, d: 550, move: undefined },
    ]);
    // шухляда — на всю довжину напрямної, середня частина — на половину з нею
    expect(moves).toEqual([
      { dir: [0, 0, 1], travel: 550 },
      { dir: [0, 0, 1], travel: 275, follow: 0 }, // 550 / 2
    ]);
  });

  it('у низькій шухляді напрямна не вища за стінки: частини стискаються пропорційно', () => {
    const G = geometryBuilder();
    addDrawerGeometry(G, { w: 574, h: 30, depth: 550 }, 600, 99, 584, () => {});
    // k = 30 / 45: висоти 45 · k = 30, 38 · k ≈ 25.33, 31 · k ≈ 20.67
    const hs = G.result()
      .boxes.filter(b => b.key === 'part.runner')
      .map(b => b.h);
    [20.667, 20.667, 25.333, 25.333, 30, 30].forEach((h, i) => expect(hs[i]).toBeCloseTo(h, 2));
  });
});

describe('drawerWarnings', () => {
  it.each([
    [{ frontW: 500, depth: 250 }, []], // межі включно — без попереджень
    [{ frontW: 500, depth: 249 }, ['check.drawerShallow']],
    [{ frontW: 200, depth: 400 }, []],
    [{ frontW: 199, depth: 400 }, ['check.drawerNarrow']],
    [{ frontW: 1000, depth: 400 }, []],
    [{ frontW: 1001, depth: 400 }, ['check.drawerWide']],
  ])('%j → %j', (p, keys) => expect(keysOf(p)).toEqual(keys));
});
