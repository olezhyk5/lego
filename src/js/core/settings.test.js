import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { EDGE_THICKNESSES, DEFAULT_SETTINGS, settingsOf, compactSettings } from './settings.js';
import { validateProject } from './registry.js';
import { projectReport } from './export.js';
import { presetProject } from './test-fixtures.js';

const schema = JSON.parse(readFileSync(join(import.meta.dirname, '../../../schema/project.v2.schema.json'), 'utf8'));

describe('налаштування проєкту', () => {
  it('товщини кромки на вибір: без кромки + EDGES за зростанням', () =>
    expect(EDGE_THICKNESSES).toEqual([0, 0.4, 0.6, 0.8, 1, 2]));
  it('у схемі ті самі товщини', () => {
    const { visible, hidden } = schema.$defs.settings.properties.edges.properties;
    expect(visible.enum).toEqual(EDGE_THICKNESSES);
    expect(hidden.enum).toEqual(EDGE_THICKNESSES);
  });
  it('за замовчуванням — як до налаштувань: видимі 1 мм, невидимі без кромки', () => {
    expect(DEFAULT_SETTINGS).toEqual({ edges: { visible: 1, hidden: 0 } });
    expect(settingsOf(presetProject('komod'))).toEqual(DEFAULT_SETTINGS);
  });
  it('compactSettings: значення за замовчуванням → поля немає', () => {
    expect(compactSettings({ edges: { visible: 1, hidden: 0 } })).toBeUndefined();
    expect(compactSettings({ edges: { visible: 1, hidden: 0.4 } })).toEqual({ edges: { visible: 1, hidden: 0.4 } });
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
