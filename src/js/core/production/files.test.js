import { describe, it, expect } from 'vitest';
import { panelPrograms, productionFiles } from './files.js';
import { projectReport } from '../export.js';
import { presetIds, presetProject } from '../presets.js';

const edges = { a1: 'pvc1', a2: null, b1: 'pvc2', b2: null };
const panel = holes => ({ key: 'part.side', mat: 'chipboard', a: 600, b: 400, q: 2, edges, holes });

// Поля блоків MPR з таким номером: [{XA: '1', …}]
const blocks = (text, code) =>
  text
    .split('\r\n\r\n')
    .filter(b => b.startsWith(`<${code} `))
    .map(b => Object.fromEntries([...b.matchAll(/^(\w+)="(.*?)"/gm)].map(m => [m[1], m[2]])));

describe('panelPrograms', () => {
  const holes = [
    { side: 'f2', x: 100, y: 50, d: 5, depth: 12 },
    { side: 'f2', x: 200, y: 50, d: 5, depth: 12 },
    { side: 'f1', x: 300, y: 80, d: 7, depth: 18 },
    { side: 'b1', x: 600, y: 60, z: 5, d: 8, depth: 22 },
    { side: 'a2', x: 70, y: 0, z: 9, d: 8, depth: 30 },
  ];

  it('один файл: пласть з глухими отворами зверху, наскрізні — разом з нею', () => {
    const [file, ...rest] = panelPrograms(panel(holes), 3, true);
    expect(rest).toEqual([]);
    expect(file.name).toBe('chipboard-18/03_side_600x400_q2.mpr');
    expect(file.text).toContain('[001\r\nL="600"\r\nB="400"\r\nD="18"\r\n]');
    // зверху f2 у правій трійці — вісь x дзеркальна: 600 - 100, 600 - 200, 600 - 300
    expect(blocks(file.text, 102).map(h => [h.XA, h.YA, h.BM, h.TI])).toEqual([
      ['500', '50', 'LS', '12'],
      ['400', '50', 'LS', '12'],
      ['300', '80', 'LSL', '18'],
    ]);
    // b1 після дзеркалення — при X = 0, свердло йде в +X; z від f2, а f2 зверху: 18 - 5 = 13, 18 - 9 = 9
    expect(blocks(file.text, 103).map(h => [h.XA, h.YA, h.ZA, h.BM])).toEqual([
      ['0', '60', '13', 'XP'],
      ['530', '0', '9', 'YP'],
    ]);
    // X0 — торець b1 (ПВХ 2), YB — a1 (ПВХ 1)
    expect(file.text).toContain('KM="edges mm: X0=2 XL=0 Y0=0 YB=1"');
  });

  it('глухі отвори з обох пластей — два файли, друга сторона без торцевих', () => {
    const files = panelPrograms(panel([...holes, { side: 'f1', x: 90, y: 20, d: 5, depth: 10 }]), 1, true);
    expect(files.map(f => f.name)).toEqual([
      'chipboard-18/01_side_600x400_q2_side1.mpr',
      'chipboard-18/01_side_600x400_q2_side2.mpr',
    ]);
    // друга сторона — f1 без дзеркалення: x = 90
    expect(blocks(files[1].text, 102).map(h => h.XA)).toEqual(['90']);
    expect(blocks(files[1].text, 103)).toEqual([]);
  });
});

describe('productionFiles', () => {
  it.each(presetIds())('%s: кожна деталь має файл, назви унікальні, отвори в межах деталі', id => {
    const s = presetProject(id);
    const R = projectReport(s);
    const files = productionFiles(s, R);
    const names = files.map(f => f.name);
    expect(new Set(names).size).toBe(names.length);
    expect(files.filter(f => !f.name.endsWith('_side2.mpr')).length).toBe(R.P.panels.length);
    files.forEach(({ text }) => {
      const [a, b] = [/^L="(.*)"/m, /^B="(.*)"/m].map(re => Number(text.match(re)[1]));
      [...blocks(text, 102), ...blocks(text, 103)].forEach(h => {
        expect(Number(h.XA)).toBeGreaterThanOrEqual(0);
        expect(Number(h.XA)).toBeLessThanOrEqual(a);
        expect(Number(h.YA)).toBeGreaterThanOrEqual(0);
        expect(Number(h.YA)).toBeLessThanOrEqual(b);
      });
    });
  });
});
