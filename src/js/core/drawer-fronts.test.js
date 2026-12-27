import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { FRONT_COLORS } from './common/drawer-fronts.js';
import { validateProject, getType } from './registry.js';
import { projectReport, projectGeometry } from './export.js';
import { presetProject } from './test-fixtures.js';

const schema = JSON.parse(readFileSync(join(import.meta.dirname, '../../../schema/project.v2.schema.json'), 'utf8'));

const komod = front => ({
  ...presetProject('komod'),
  ...(front ? { settings: { drawers: { runner: 'quadroV6', front } } } : {}),
});
const fronts = list => list.filter(p => p.key === 'part.drawerFront');
const report = s => projectReport(s);
const looks = s => [...new Set(fronts(projectGeometry(s, getType(s.type).layout(s)).boxes).map(b => b.look))];

describe('колір фасадів шухляд', () => {
  it('за замовчуванням — у колір корпусу: без color, у 3D як корпус', () => {
    expect(fronts(report(komod()).P.panels).map(p => p.color)).not.toContain('white');
    expect(looks(komod())).toEqual(['wood']);
  });
  it('білий: color у плитах фасадів, окремий рядок листів, білі в 3D', () => {
    const { P, sheets } = report(komod('white'));
    expect(fronts(P.panels).length).toBeGreaterThan(0);
    expect(fronts(P.panels).every(p => p.color === 'white')).toBe(true);
    expect(P.panels.filter(p => p.mat === 'chipboard' && p.color).every(p => p.key === 'part.drawerFront')).toBe(true);
    expect(sheets.filter(r => r.mat === 'chipboard').map(r => r.color)).toEqual([undefined, 'white']);
    expect(looks(komod('white'))).toEqual(['frontWhite']);
  });
  it('валідація: front необов’язковий, інше значення — помилка', () => {
    const ok = validateProject({
      ...presetProject('komod'),
      settings: { drawers: { runner: 'quadroV6', front: 'white' } },
    });
    expect(ok.ok && ok.project.settings).toEqual({ drawers: { runner: 'quadroV6', front: 'white' } });
    const bad = validateProject({
      ...presetProject('komod'),
      settings: { drawers: { runner: 'quadroV6', front: 'red' } },
    });
    expect(!bad.ok && bad.errors.map(e => e.path)).toEqual([['settings', 'drawers', 'front']]);
  });
  it('у схемі ті самі кольори', () =>
    expect(schema.$defs.settings.properties.drawers.properties.front.enum).toEqual(FRONT_COLORS));
});
