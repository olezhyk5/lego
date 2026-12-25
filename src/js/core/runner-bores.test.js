import { describe, it, expect } from 'vitest';
import { RUNNERS } from './common/runners.js';
import { projectGeometry } from './export.js';
import { presetProject } from './presets.js';
import { getType } from './registry.js';

describe('шухляди по обидва боки перегородки', () => {
  const s = presetProject('shelving.drawers');
  const zones = [{ type: 'drawers', count: 2, height: 'auto' }];
  const two = { ...s, sections: [0, 1].map(() => ({ width: 'auto', zones })) };

  it.each(RUNNERS)('%s: шурупи напрямних навпроти один одного не стають', runner => {
    const project = { ...two, settings: { drawers: { runner } } };
    const type = getType(project.type);
    const { bores } = projectGeometry(project, type.layout(project));
    // пласті перегородки: права стінка лівого прорізу (dir 1) і ліва стінка правого (dir -1)
    const face = dir => bores.filter(b => b.axis === 'x' && b.dir === dir && Math.abs(b.x - s.W / 2) < 20);
    const [left, right] = [face(1), face(-1)];
    expect(left.length).toBeGreaterThan(0);
    expect(right).toHaveLength(left.length);
    right.forEach(b => expect(left.some(o => o.y === b.y && Math.abs(o.z - b.z) < 4.5)).toBe(false));
  });
});
