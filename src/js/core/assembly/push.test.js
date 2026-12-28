import { describe, it, expect } from 'vitest';
import { projectAssembly } from './index.js';
import { projectReport } from '../export.js';
import { presetProject, DEFAULT_PRESET } from '../presets.js';

describe('інструкція — двері й push-to-open', () => {
  const s = { ...presetProject(DEFAULT_PRESET), doors: 'hinged' };
  const keysIn = (project, id) => {
    const R = projectReport(project);
    const step = projectAssembly(project, R).steps.find(x => x.title.key.startsWith(id));
    return { step, items: step.items.map(r => R.P.items[r.row].key) };
  };

  it('з ручками: у кроці дверей петлі, ручки й гвинти', () => {
    const { items } = keysIn(s, 'assembly.doors');
    expect(items).toEqual(expect.arrayContaining(['part.hinge', 'part.hingePlate', 'part.handle', 'part.handleScrew']));
  });

  it('push-to-open: штовхачі замість ручок і свій текст', () => {
    const push = { ...s, settings: { opening: { type: 'push' } } };
    const { step, items } = keysIn(push, 'assembly.doors');
    expect(items).toContain('part.pushLatch');
    expect(items).not.toContain('part.handle');
    expect(JSON.stringify(step)).toContain('assembly.doors.hingesPush');
  });
});
