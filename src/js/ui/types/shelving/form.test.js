// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { setupDom, createTestApp, ref, click } from '../../test-dom.js';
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
  it('габарити, задня стінка за замовчуванням і картки секцій', () => {
    expect(ref('W').value).toBe('1200');
    expect(ref('back').checked).toBe(true);
    expect(ref('baseLegs').checked).toBe(false);
    expect($$('[data-section]')).toHaveLength(3);
  });

  it('у зоні лише види стелажа: порожня, полиці, шухляди', () => {
    const opts = [...$('[data-section="0"] [data-field="zType"]').options].map(o => o.value);
    expect(opts).toEqual(['empty', 'shelves', 'drawers']);
  });

  it('без задньої стінки → back: false, з нею — поля немає', () => {
    click(ref('back'));
    expect(store.state.back).toBe(false);
    expect(app.update).toHaveBeenLastCalledWith(false);
    click(ref('back'));
    expect('back' in store.state).toBe(false);
  });

  it('«Додати секцію» додає й вибирає нову', () => {
    click(ref('addSec'));
    expect(store.state.sections).toHaveLength(4);
    expect(store.ui.sel).toBe(3);
    expect(app.update).toHaveBeenLastCalledWith(true);
  });
});
