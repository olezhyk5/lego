import { describe, it, expect } from 'vitest';
import { confirmatLevels, drawerSideHoles, drawerWallHoles, drawerFrontHoles } from './drawer-holes.js';
import { drawerBox, drawerConfirmatCount, drawerFrontHoles as frontHolesOf, drawerFrontScrewCount } from './drawers.js';

// Поріг третього конфірмата, як DRAWER_TALL_H у drawers.js
const TALL = 200;
// Корпус шухляди на боковій напрямній: проріз 600, фасад 196, D 600 → w 574, h 156, depth 550 (drawers.test.js)
const box = { w: 574, h: 156, depth: 550, under: false };
// дно з ДВП
const BOTTOM = 3;

describe('confirmatLevels — висоти конфірматів у стінці', () => {
  it.each([
    [156, [32, 124]], // 32 від верху й низу: 156 - 32
    [60, [15, 45]], // низька стінка: відступ 60 / 4 = 15, а не 32
    [240, [32, 120, 208]], // вище за 200 — третій посередині: 240 / 2
    [20, [5, 15]], // 20 / 4 = 5; отвори Ø 7 на відстані 10 — не перетинаються (7 + 2 = 9)
    [14, [7]], // 14 / 4 = 3,5 → 3,5 і 10,5: 7 < 9 — один посередині
  ])('h %d → %j', (h, ys) => expect(confirmatLevels(h, TALL)).toEqual(ys));

  it('нижня межа (паз під дно): осі, нижчі за неї, піднімаються', () => {
    expect(confirmatLevels(60, TALL, 21)).toEqual([21, 45]);
  });
});

describe('drawerSideHoles — боковина шухляди', () => {
  it('наскрізні Ø7 з пласті по осях стінок: 18 / 2 = 9 від торців', () => {
    const hole = (x, y) => ({ side: 'f1', x, y, d: 7, depth: 18 });
    expect(drawerSideHoles(box, TALL, BOTTOM)).toEqual([hole(9, 32), hole(9, 124), hole(541, 32), hole(541, 124)]); // 550 - 9
  });
});

describe('drawerWallHoles — стінки шухляди', () => {
  // стінка між боковинами: 574 - 2*18 = 538
  const end = (side, x, y) => ({ side, x, y, z: 9, d: 4.5, depth: 35 }); // посередині товщини 18; 50 - 18 + 3; Ø 4,5 — торцеве свердло верстатів iFurn
  const ends = [end('b2', 0, 32), end('b2', 0, 124), end('b1', 538, 32), end('b1', 538, 124)];

  it('задня: лише торці під різьбу конфірматів', () => {
    expect(drawerWallHoles(box, TALL, BOTTOM, false)).toEqual(ends);
  });

  it('передня: ще наскрізні Ø3 під шурупи фасаду по кутах, 40 мм від країв', () => {
    const screw = (x, y) => ({ side: 'f1', x, y, d: 3, depth: 18 });
    expect(drawerWallHoles(box, TALL, BOTTOM, true)).toEqual([
      ...ends,
      screw(40, 40),
      screw(498, 40), // 538 - 40
      screw(40, 116), // 156 - 40
      screw(498, 116),
    ]);
  });

  it('мала стінка: відступ шурупів не більше третини розміру', () => {
    const screws = drawerWallHoles({ w: 574, h: 60 }, TALL, BOTTOM, true).filter(h => h.d === 3);
    expect(screws.map(h => h.y)).toEqual([20, 20, 40, 40]); // 60 / 3 = 20
  });

  it('дуже мала стінка: ряди шурупів, отвори яких перетинаються, зливаються в один', () => {
    // 12 / 3 = 4 → 4 і 8: 4 < 3 + 2 — один ряд посередині, 6
    const screws = drawerWallHoles({ w: 574, h: 12 }, TALL, BOTTOM, true).filter(h => h.d === 3);
    expect(screws.map(h => [h.x, h.y])).toEqual([
      [40, 6],
      [498, 6],
    ]);
  });
});

describe('drawerFrontHoles — фасад шухляди', () => {
  it('глухі Ø2,5 × 10 з внутрішнього боку навпроти отворів передньої стінки', () => {
    // фасад 594: стінка 538 посередині → (594 - 538) / 2 = 28 від краю; низ стінок на 13 над низом фасаду
    const hole = (x, y) => ({ side: 'f2', x, y, d: 2.5, depth: 10 });
    expect(drawerFrontHoles(594, box, 13)).toEqual([
      hole(68, 53), // 28 + 40, 13 + 40
      hole(526, 53), // 28 + 498
      hole(68, 129), // 13 + 116
      hole(526, 129),
    ]);
  });

  it('drawers.js: низ стінок = зазор 10 + дно з ДВП 3', () => {
    expect(frontHolesOf(594, box)).toEqual(drawerFrontHoles(594, box, 13));
  });
});

describe('кількість отворів = кількість кріплень у специфікації', () => {
  it.each([156, 240, 12])('стінки %d мм: конфірмати й шурупи фасаду', h => {
    const b = drawerBox(600, h + 40, 600, 'versalitePlus');
    const sides = 2 * drawerSideHoles(b, TALL, BOTTOM).length;
    const ends = [false, true].flatMap(front => drawerWallHoles(b, TALL, BOTTOM, front)).filter(x => x.side !== 'f1');
    expect(sides).toBe(drawerConfirmatCount(b));
    expect(ends).toHaveLength(drawerConfirmatCount(b));
    expect(frontHolesOf(594, b)).toHaveLength(drawerFrontScrewCount(b));
  });
});
