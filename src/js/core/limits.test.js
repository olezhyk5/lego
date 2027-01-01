import { describe, it, expect } from 'vitest';
import { applyLimits } from './limits.js';
import { presetProject } from './presets.js';

describe('applyLimits', () => {
  it('шафа вища за 2700 → 2700 і попередження', () => {
    const s = { ...presetProject('wardrobe.wardrobe'), H: 3000 };
    expect(applyLimits(s)).toEqual([{ key: 'limit.height', params: { max: 2700 } }]);
    expect(s.H).toBe(2700);
  });

  it('2700 і менше не змінюється', () => {
    const s = { ...presetProject('wardrobe.wardrobe'), H: 2700 };
    expect(applyLimits(s)).toEqual([]);
    expect(s.H).toBe(2700);
  });

  it('стелаж вищий за 2700 → 2700', () => {
    const s = { type: 'shelving', H: 3000 };
    expect(applyLimits(s)).toEqual([{ key: 'limit.height', params: { max: 2700 } }]);
    expect(s.H).toBe(2700);
  });

  it.each(['wardrobe', 'shelving'])('%s: секції ширші за 1000 → 1000, одне попередження', type => {
    const s = { type, H: 2000, sections: [{ width: 1200 }, { width: 'auto' }, { width: 1500 }, { width: 700 }] };
    expect(applyLimits(s)).toEqual([{ key: 'limit.sectionWidth', params: { max: 1000, from: 400, to: 800 } }]);
    expect(s.sections.map(c => c.width)).toEqual([1000, 'auto', 1000, 700]);
  });

  it('тип без меж не змінюється', () => {
    const s = { type: 'kitchen', H: 3000 };
    expect(applyLimits(s)).toEqual([]);
    expect(s.H).toBe(3000);
  });
});
