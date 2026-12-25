import { describe, it, expect } from 'vitest';
import { applyRunnerParts, RUNNERS } from './runners.js';
import { projectReport, itemName } from '../export.js';
import { presetProject } from '../presets.js';
import { t } from '../../i18n/index.js';

const runners = s => projectReport(s).P.items.filter(i => i.key === 'part.runner');

describe('направляючі шухляд', () => {
  it('model отримує лише part.runner', () => {
    const P = { panels: [], items: [{ key: 'part.runner' }, { key: 'part.rod' }] };
    expect(applyRunnerParts(P, 'blum560f').items).toEqual([
      { key: 'part.runner', model: 'blum560f' },
      { key: 'part.rod' },
    ]);
  });

  it.each(['wardrobe.komod', 'shelving.drawers', 'kitchen.full'])('%s: за замовчуванням GTV Modern Slide 3D', id => {
    const rows = runners(presetProject(id));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every(r => r.model === 'modernSlide3d')).toBe(true);
  });

  it('модель за settings.drawers, кількість і довжина ті самі', () => {
    const s = presetProject('wardrobe.komod');
    const chosen = { ...s, settings: { drawers: { runner: 'quadroV6' } } };
    expect(runners(chosen)).toEqual(runners(s).map(r => ({ ...r, model: 'quadroV6' })));
  });

  it('кожна модель має назву, і вона є в назві рядка', () => {
    RUNNERS.forEach(id => {
      expect(t(`runner.${id}`)).not.toBe(`runner.${id}`);
      expect(itemName({ key: 'part.runner', model: id })).toBe(`Напрямні (пара), ${t(`runner.${id}`)}`);
    });
  });
});
