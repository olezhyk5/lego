import { describe, it, expect } from 'vitest';
import { cutTotals } from './sheets.js';

const panel = (mat, a, b, q, color) => ({ key: 'part.side', mat, a, b, q, ...(color ? { color } : {}) });

describe('cutTotals', () => {
  it('сумарний периметр плит ДСП усіх кольорів, м; ДВП і стільниця не входять', () => {
    const panels = [
      panel('chipboard', 2000, 600, 2), // 2 × 2 × (2000 + 600) = 10400
      panel('chipboard', 564, 101, 3, 'white'), // 3 × 2 × (564 + 101) = 3990
      panel('hardboard', 2000, 900, 1),
      panel('worktop', 1800, 600, 1),
    ];
    // (10400 + 3990) / 1000 = 14,39
    expect(cutTotals(panels)).toEqual([{ mat: 'chipboard', length: 14.39 }]);
  });

  it('без плит ДСП — порожньо', () => {
    expect(cutTotals([panel('hardboard', 500, 500, 1)])).toEqual([]);
  });
});
