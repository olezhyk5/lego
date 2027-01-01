import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { EDGE_THICKNESSES, DEFAULT_SETTINGS, settingsOf, compactSettings } from './settings.js';
import { BACK_COLORS } from './common/back.js';
import { validateProject, getType } from './registry.js';
import { projectReport, projectGeometry } from './export.js';
import { presetProject as presetOf } from './presets.js';
import { edgeRuns } from './common/edges.js';
import { presetProject, expectGeometryMatchesParts } from './test-fixtures.js';

const schema = JSON.parse(readFileSync(join(import.meta.dirname, '../../../schema/project.v2.schema.json'), 'utf8'));

describe('налаштування проєкту', () => {
  it('товщини кромки на вибір: без кромки + EDGES за зростанням', () =>
    expect(EDGE_THICKNESSES).toEqual([0, 0.4, 0.6, 0.8, 1, 2]));
  it('у схемі ті самі товщини', () => {
    const { visible, hidden } = schema.$defs.settings.properties.edges.properties;
    expect(visible.enum).toEqual(EDGE_THICKNESSES);
    expect(hidden.enum).toEqual(EDGE_THICKNESSES);
  });
  it('за замовчуванням — як до налаштувань: видимі 1 мм, невидимі без кромки, біла задня стінка', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      edges: { visible: 1, hidden: 0 },
      back: { enabled: true, color: 'white' },
      sides: { left: true, right: true },
      drawers: { runner: 'quadroV6', front: 'carcass', handle: 'handle' },
      opening: { type: 'handle' },
    });
    expect(settingsOf(presetProject('komod'))).toEqual(DEFAULT_SETTINGS);
  });
  it('compactSettings: значення за замовчуванням → поля немає', () => {
    const back = { enabled: true, color: 'white' };
    const sides = { left: true, right: true };
    const drawers = { runner: 'quadroV6', front: 'carcass', handle: 'handle' };
    const opening = { type: 'handle' };
    expect(compactSettings({ edges: { visible: 1, hidden: 0 }, back, sides, drawers, opening })).toBeUndefined();
    expect(compactSettings({ edges: { visible: 1, hidden: 0.4 }, back, sides, drawers, opening })).toEqual({
      edges: { visible: 1, hidden: 0.4 },
      back,
      sides,
      drawers: { runner: 'quadroV6', front: 'carcass' }, // ручки за замовчуванням не записуються
      opening,
    });
  });
  it('settingsOf: розділу немає → значення за замовчуванням, інші розділи не чіпає', () => {
    const p = { ...presetProject('komod'), settings: { back: { enabled: false, color: 'carcass' } } };
    expect(settingsOf(p)).toEqual({
      edges: { visible: 1, hidden: 0 },
      back: { enabled: false, color: 'carcass' },
      sides: { left: true, right: true },
      drawers: { runner: 'quadroV6', front: 'carcass', handle: 'handle' },
      opening: { type: 'handle' },
    });
  });
  it.each(['modernSlide3d', 'blum560f'])('прибрана модель напрямних %s читається як Hettich Quadro V6', runner => {
    const res = validateProject({
      ...presetProject('komod'),
      version: 2,
      type: 'wardrobe',
      settings: { drawers: { runner } },
    });
    expect(res.project.settings).toEqual({ drawers: { runner: 'quadroV6' } });
  });
  it('у схемі ті самі кольори задньої стінки', () =>
    expect(schema.$defs.settings.properties.back.properties.color.enum).toEqual(BACK_COLORS));
  it('валідація задньої стінки: enabled — boolean, color — зі списку', () => {
    const ok = validateProject({
      ...presetProject('komod'),
      settings: { back: { enabled: false, color: 'carcass', x: 1 } },
    });
    expect(ok.ok && ok.project.settings).toEqual({ back: { enabled: false, color: 'carcass' } });
    const bad = validateProject({ ...presetProject('komod'), settings: { back: { enabled: 1, color: 'black' } } });
    expect(!bad.ok && bad.errors.map(e => e.path)).toEqual([
      ['settings', 'back', 'enabled'],
      ['settings', 'back', 'color'],
    ]);
  });
  it('валідація боковин: left і right — boolean, невідомі поля відкидаються', () => {
    const ok = validateProject({ ...presetProject('komod'), settings: { sides: { left: false, right: true, x: 1 } } });
    expect(ok.ok && ok.project.settings).toEqual({ sides: { left: false, right: true } });
    const bad = validateProject({ ...presetProject('komod'), settings: { sides: { left: 'no' } } });
    expect(!bad.ok && bad.errors.map(e => e.path)).toEqual([
      ['settings', 'sides', 'left'],
      ['settings', 'sides', 'right'],
    ]);
  });
  it('невидимі боковини змінюють лише кріплення: плити й габарити ті самі, мініфікси → конфірмати', () => {
    const s = presetProject('komod');
    const hidden = { ...s, settings: { sides: { left: false, right: false } } };
    const plain = p => ({ ...p, holes: undefined });
    const a = projectReport(hidden);
    const b = projectReport(s);
    expect(a.P.panels.map(plain)).toEqual(b.P.panels.map(plain));
    const q = (R, key) => R.P.items.find(i => i.key === key)?.q;
    // комод має цоколь без опор: ще 4 конфірмати замість 4 його шкантів
    expect(q(a, 'part.confirmat')).toBe(q(b, 'part.minifix') + 4);
    expect(q(a, 'part.dowel')).toBe(q(b, 'part.dowel') - 4);
  });
  it('валідація зберігає налаштування й відкидає невідомі поля', () => {
    const p = { ...presetProject('komod'), settings: { edges: { visible: 0.8, hidden: 0.4, x: 1 }, junk: true } };
    const res = validateProject(p);
    expect(res.ok && res.project.settings).toEqual({ edges: { visible: 0.8, hidden: 0.4 } });
  });
  it('невідома товщина — помилка з шляхом до поля', () => {
    const res = validateProject({ ...presetProject('komod'), settings: { edges: { visible: 1, hidden: 0.5 } } });
    expect(res.ok).toBe(false);
    expect(!res.ok && res.errors[0]).toMatchObject({ key: 'validate.enum', path: ['settings', 'edges', 'hidden'] });
  });
  it('звіт: з невидимою кромкою з’являється другий тип, видимої не меншає', () => {
    const base = projectReport(presetProject('komod')).edges;
    const thin = projectReport({ ...presetProject('komod'), settings: { edges: { visible: 1, hidden: 0.4 } } }).edges;
    expect(base.map(r => r.edge)).toEqual(['pvc1']);
    expect(thin.map(r => r.edge)).toEqual(['pvc1', 'pvc04']);
    expect(thin[0].length).toBe(base[0].length);
  });
});

// Точна довжина кромки типу edge у специфікації, мм
const edgeMm = (panels, edge) =>
  panels.reduce((sum, p) => sum + p.q * edgeRuns(p).reduce((s, r) => s + (r.edge === edge ? r.n * r.l : 0), 0), 0);

describe('звіт і модель за settings.back', () => {
  const s = presetOf('shelving.open'); // 1200 × 1800 × 350, 3 секції по 3 полиці
  const off = { ...s, settings: { back: { enabled: false, color: 'white' } } };

  it('за замовчуванням — біла задня стінка; ДВП у підсумку листів — з кольором', () => {
    const R = projectReport(s);
    expect(R.P.panels.find(p => p.key === 'part.back').color).toBe('white');
    expect(R.sheets.find(r => r.mat === 'hardboard').color).toBe('white');
  });

  it('без стінки видимої кромки більше на задні торці', () => {
    const base = edgeMm(projectReport(s).P.panels, 'pvc1');
    const without = edgeMm(projectReport(off).P.panels, 'pvc1');
    // боковини 2 × 1792, кришка 1164, дно 1164, перегородки 2 × 1664 (1800 - 100 - 18 - 18), полиці 3 × 376 і знімні 6 × 374
    expect(without - base).toBe(2 * 1792 + 1164 + 1164 + 2 * 1664 + 3 * 376 + 6 * 374);
  });

  it('без стінки — без ДВП у підсумку листів і без боксу в моделі', () => {
    expect(projectReport(off).sheets.map(r => r.mat)).toEqual(['chipboard']);
    const L = getType('shelving').layout(off);
    expect(projectGeometry(off, L).boxes.filter(b => b.key === 'part.back')).toEqual([]);
  });

  it('плита за шухлядами — лише без задньої стінки, у специфікації й моделі', () => {
    const k = presetOf('wardrobe.komod');
    const kOff = { ...k, settings: { back: { enabled: false, color: 'white' } } };
    const plates = s => projectReport(s).P.panels.filter(p => p.key === 'part.drawerZoneBack');
    const boxes = s => projectGeometry(s, getType(s.type).layout(s)).boxes.filter(b => b.key === 'part.drawerZoneBack');
    expect(plates(k)).toEqual([]);
    expect(boxes(k)).toEqual([]);
    // комод 1000 × 900 × 450 на цоколі 100: одна секція 1000 - 2*18 = 964, ряд шухляд від дна до кришки
    // 900 - 100 - 18 - 18 = 764
    expect(plates(kOff)).toMatchObject([{ mat: 'chipboard', a: 764, b: 964, q: 1 }]);
    expect(boxes(kOff)).toHaveLength(1);
    // задня площина плити врівень із задньою площиною корпусу (z = 0)
    expect(boxes(kOff)[0]).toMatchObject({ z: 0, d: 18 });
  });

  it('геометрія = специфікація і без задньої стінки, для кожного типу', () => {
    ['wardrobe.komod', 'kitchen.full', 'shelving.open'].forEach(id => {
      const p = { ...presetOf(id), settings: { back: { enabled: false, color: 'carcass' } } };
      const L = getType(p.type).layout(p);
      expectGeometryMatchesParts(projectGeometry(p, L), projectReport(p).P);
    });
  });
});
