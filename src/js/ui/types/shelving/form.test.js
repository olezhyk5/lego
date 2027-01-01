// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { setupDom, createTestApp, ref, click, typeInto } from '../../test-dom.js';
import { createShelvingForm } from './form.js';
import { presetProject } from '../../../core/presets.js';
import { projectReport } from '../../../core/export.js';
import { $, $$ } from '../../../utils/dom.js';

let app, store, form;
const render = () => form.render(projectReport(store.state).L);

beforeEach(() => {
  setupDom();
  app = createTestApp();
  store = app.store;
  store.setProject(presetProject('shelving.open'), 'shelving.open');
  form = createShelvingForm({ setup: ref('formSetup'), main: ref('formMain') }, app);
  form.sync();
  render();
});

describe('форма стелажа', () => {
  it('габарити, основа і картки секцій', () => {
    expect(ref('W').value).toBe('1200');
    expect(ref('plinth')).toBeNull(); // цоколь — у налаштуваннях
    expect(form.settingsSections().map(x => x.id)).toEqual(['plinth', 'doors']);
    expect($$('[data-section]')).toHaveLength(3);
  });

  it('у зоні лише види стелажа: порожня, полиці, шухляди', () => {
    const opts = [...$('[data-section="0"] [data-field="zType"]').options].map(o => o.value);
    expect(opts).toEqual(['empty', 'shelves', 'drawers']);
  });

  it('«Однакова ширина» переводить усі секції в auto', () => {
    expect(ref('equalSec').disabled).toBe(true);
    typeInto($('[data-section="0"] [data-field="secWidth"]'), '500');
    form.refresh(projectReport(store.state).L);
    expect(ref('equalSec').disabled).toBe(false);
    click(ref('equalSec'));
    expect(store.state.sections.map(c => c.width)).toEqual(['auto', 'auto', 'auto']);
    expect(app.update).toHaveBeenLastCalledWith(true);
    render();
    expect(ref('equalSec').disabled).toBe(true);
  });

  it('«Додати секцію» додає й вибирає нову', () => {
    click(ref('addSec'));
    expect(store.state.sections).toHaveLength(4);
    expect(store.ui.sel).toBe(3);
    expect(app.update).toHaveBeenLastCalledWith(true);
  });
});
