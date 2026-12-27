import { describe, it, expect } from 'vitest';
import { presetProject } from '../presets.js';
import { projectReport } from '../export.js';
import { projectAssembly } from './index.js';

const NO_BACK = { back: { enabled: false, color: 'white' } };
const build = extra => {
  const s = { ...presetProject('wardrobe.wardrobe'), ...extra };
  const R = projectReport(s);
  const steps = projectAssembly(s, R).steps;
  // скільки цокольних планок додають кроки інструкції
  const planks = steps
    .flatMap(st => st.panels ?? [])
    .filter(p => R.P.panels[p.row].key === 'part.plinth')
    .reduce((n, p) => n + p.q, 0);
  return { steps, planks, step: id => steps.find(st => st.id === id) };
};
const keys = st => [st.title.key, ...st.notes.map(n => n.key)];

describe('інструкція: передня й задня цокольні планки', () => {
  it('без ніжок обидві планки збираються разом із корпусом', () => {
    expect(build({ settings: NO_BACK }).planks).toBe(2);
    expect(build({}).planks).toBe(1);
  });

  it('на ніжках — тексти про обидві планки', () => {
    const { planks, step } = build({ settings: NO_BACK, base: 'legs' });
    expect(planks).toBe(2);
    expect(keys(step('clips'))).toEqual(['assembly.clips.title', 'assembly.clips.screwBoth']);
    expect(keys(step('plinth'))).toEqual(['assembly.plinth.titleBoth', 'assembly.plinth.clipBoth']);
  });

  it('кроки з планками малюються знизу, щоб було видно задню', () => {
    for (const base of ['plinth', 'legs']) {
      const { steps } = build({ settings: NO_BACK, base });
      const withPlinth = steps.filter(st => st.panels?.length && st.view === 'below');
      expect(withPlinth.length).toBeGreaterThan(0);
    }
    expect(build({ base: 'legs' }).step('plinth').view).not.toBe('below');
  });

  it('із задньою стінкою тексти про одну планку', () => {
    const { step } = build({ base: 'legs' });
    expect(keys(step('plinth'))).toEqual(['assembly.plinth.title', 'assembly.plinth.clip']);
  });
});
