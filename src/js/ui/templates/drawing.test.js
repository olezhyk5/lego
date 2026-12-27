import { describe, it, expect } from 'vitest';
import { projectDrawings } from '../../core/drawings.js';
import { createProject } from '../../core/project-format.js';
import { preset, PLINTH } from '../../core/test-fixtures.js';
import { viewSvg } from './drawing.js';

const project = createProject('wardrobe', { ...preset('wardrobe'), ...PLINTH, doors: 'hinged' });

const circles = svg =>
  [...svg.matchAll(/<circle class="drawing__hole[^"]*" data-hole="\d+" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map(
    m => ({ x: Number(m[1]), y: Number(m[2]), r: Number(m[3]) }),
  );

describe('креслення дверей із чашками петель', () => {
  const doors = projectDrawings(project).filter(d => d.panel.key === 'part.door');

  it('чашка не перекриває отвори шурупів: кола не торкаються з урахуванням обводки', () => {
    expect(doors.length).toBeGreaterThan(0);
    doors.forEach(d => {
      const marks = circles(viewSvg(d, 0));
      expect(marks).toHaveLength(d.holes.length);
      marks.forEach((a, i) =>
        marks.slice(i + 1).forEach(b => {
          // обводка 1 px додає по 0,5 px до кожного радіуса
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${d.panel.a}×${d.panel.b}`).toBeGreaterThan(a.r + b.r + 1);
        }),
      );
    });
  });

  it('чашка помітно більша за шуруп, а креслення не розтягується на всю ширину', () => {
    const svg = viewSvg(doors[0], 0);
    const radii = circles(svg).map(c => c.r);
    expect(Math.max(...radii)).toBeGreaterThan(3 * Math.min(...radii));
    expect(svg).toContain('drawing__svg--tall');
  });
});
