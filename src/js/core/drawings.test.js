import uk from '../i18n/locales/uk.js';
import { describe, it, expect } from 'vitest';
import { partDrawing, partNumbers, projectDrawings } from './drawings.js';
import { projectReport } from './export.js';
import { typeIds } from './registry.js';
import { presetIds, presetProject } from './presets.js';

const edges = { a1: null, a2: null, b1: null, b2: null };
const panel = holes => ({ key: 'part.side', mat: 'chipboard', a: 600, b: 400, q: 1, edges, holes });

describe('partNumbers', () => {
  it('нумерує лише деталі ДСП по порядку', () => {
    const list = [panel([]), { ...panel([]), mat: 'hardboard' }, panel([])];
    expect([...partNumbers(list).values()]).toEqual([1, 2]);
    expect(partNumbers(list).has(list[1])).toBe(false);
  });
});

describe('partDrawing', () => {
  const holes = [
    { side: 'b1', x: 600, y: 50, z: 9, d: 8, depth: 22 },
    { side: 'f2', x: 100, y: 50, d: 5, depth: 12 },
    { side: 'f1', x: 300, y: 80, d: 7, depth: 18 },
    { side: 'f2', x: 100, y: 30, d: 8, depth: 12 },
  ];

  it('спершу пласть з більшою кількістю отворів, далі торці; номери за x, y', () => {
    const d = partDrawing(panel(holes), 3, true);
    expect(d.views.map(v => v.face)).toEqual(['f2', 'f1']);
    expect(d.holes.map(h => [h.n, h.side, h.y])).toEqual([
      [1, 'f2', 30],
      [2, 'f2', 50],
      [3, 'f1', 80],
      [4, 'b1', 50],
    ]);
    // 18 мм — товщина ДСП: отвір наскрізний
    expect(d.holes.map(h => h.through)).toEqual([false, false, true, false]);
  });

  it('дзеркалить вид з другого боку осей', () => {
    expect(partDrawing(panel(holes), 1, true).views.map(v => v.mirrored)).toEqual([true, false]);
    expect(partDrawing(panel(holes), 1, false).views.map(v => v.mirrored)).toEqual([false, true]);
  });

  it('без отворів — один вид', () => {
    expect(partDrawing(panel(undefined), 1, true)).toMatchObject({ views: [{ face: 'f1' }], holes: [] });
  });
});

describe('projectDrawings', () => {
  it.each(typeIds().flatMap(presetIds))('%s: кожна деталь ДСП має номер і всі свої отвори', id => {
    const s = presetProject(id);
    const chipboard = projectReport(s).P.panels.filter(p => p.mat === 'chipboard');
    const drawings = projectDrawings(s);
    expect(drawings.map(d => d.number)).toEqual(chipboard.map((_, i) => i + 1));
    drawings.forEach((d, i) => expect(d.holes).toHaveLength(chipboard[i].holes?.length ?? 0));
  });
});

it.each(presetIds())('%s: кожен отвір має призначення з перекладом', id => {
  for (const h of projectDrawings(presetProject(id)).flatMap(d => d.holes)) {
    expect(h.use, `${h.side} d=${h.d}`).toBeDefined();
    expect(uk.hole).toHaveProperty(h.use);
  }
});
