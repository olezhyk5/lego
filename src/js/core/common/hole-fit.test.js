import { describe, it, expect } from 'vitest';
import { holesClash, mergeClose, slideClear } from './hole-fit.js';

describe('holesClash — отвори перетинаються з урахуванням перемички 2 мм', () => {
  it('Ø 8 і Ø 5: межа 8 / 2 + 5 / 2 + 2 = 8,5', () => {
    expect(holesClash(8.4, 8, 5)).toBe(true);
    expect(holesClash(8.5, 8, 5)).toBe(false);
  });
});

describe('mergeClose — ряд точок з отворами одного діаметра', () => {
  it('далекі точки не змінюються', () => {
    expect(mergeClose([32, 124], 7)).toEqual([32, 124]);
  });

  it('ближчі за діаметр + 2 мм зливаються в одну посередині', () => {
    expect(mergeClose([10, 15, 40], 5)).toEqual([12.5, 40]); // 15 - 10 = 5 < 5 + 2; (10 + 15) / 2
  });

  it('ланцюжок близьких точок — одна точка в середньому', () => {
    expect(mergeClose([0, 6, 12], 5)).toEqual([6]); // (0 + 6 + 12) / 3
  });
});

describe('slideClear — зсув точки ряду від зайнятих місць', () => {
  const opts = { lo: 20, hi: 380, gap: 16, placed: [] };
  // зайнято все ближче 12 мм від 50 і від 350 (напр. гніздо Ø 15 проти отвору Ø 5: 7,5 + 2,5 + 2)
  const free = q => Math.abs(q - 50) >= 12 && Math.abs(q - 350) >= 12;

  it('вільне місце — без зсуву', () => {
    expect(slideClear(200, { ...opts, free })).toBe(200);
  });

  it('кроком 8 мм, спершу до середини ряду: ± 8 замало, + 16 — вільно', () => {
    expect(slideClear(50, { ...opts, free })).toBe(66);
    expect(slideClear(350, { ...opts, free })).toBe(334); // біля кінця ряду — углиб, тобто вниз
  });

  it('не ближче gap до вже поставлених точок ряду і не за межами ряду', () => {
    // 66 зайнято сусідньою точкою (ближче 16), 34 — вільне й у межах
    expect(slideClear(50, { ...opts, placed: [70], free })).toBe(34);
  });

  it('місця немає в межах 32 мм — точка лишається на місці', () => {
    expect(slideClear(50, { ...opts, free: () => false })).toBe(50);
  });
});
