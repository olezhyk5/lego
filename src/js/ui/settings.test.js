// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { setupDom, createTestApp, ref, click, typeInto } from './test-dom.js';
import { initSettings, SECTIONS } from './settings.js';
import { presetProject } from '../core/presets.js';
import { $, $$ } from '../utils/dom.js';

let app;
beforeEach(() => {
  setupDom();
  app = createTestApp();
  app.store.setProject(presetProject('wardrobe.komod'), 'wardrobe.komod');
  initSettings(app);
});

const open = () => click(ref('settings'));
const save = () => ref('modalForm').dispatchEvent(new Event('submit', { cancelable: true }));

describe('попап налаштувань', () => {
  it('показує значення за замовчуванням і всі товщини', () => {
    open();
    expect(ref('modal').open).toBe(true);
    expect($('[data-field="edgeVisible"]').value).toBe('1');
    expect($('[data-field="edgeHidden"]').value).toBe('0');
    expect($$('[data-field="edgeHidden"] option').map(o => o.textContent)).toEqual([
      'Без кромки',
      '0,4 мм',
      '0,6 мм',
      '0,8 мм',
      '1 мм',
      '2 мм',
    ]);
  });

  it('«Зберегти» записує налаштування в проєкт і оновлює звіт', () => {
    open();
    typeInto($('[data-field="edgeHidden"]'), '0.4', 'change');
    save();
    expect(app.store.state.settings).toEqual({ edges: { visible: 1, hidden: 0.4 } });
    expect(app.update).toHaveBeenCalledWith(false);
    expect(ref('modal').open).toBe(false);
  });

  it('значення за замовчуванням — поля settings немає', () => {
    app.store.state.settings = { edges: { visible: 1, hidden: 0.4 } };
    open();
    expect($('[data-field="edgeHidden"]').value).toBe('0.4');
    typeInto($('[data-field="edgeHidden"]'), '0', 'change');
    save();
    expect('settings' in app.store.state).toBe(false);
  });

  it('«Скасувати» не змінює проєкт', () => {
    open();
    typeInto($('[data-field="edgeVisible"]'), '2', 'change');
    click($('button[data-modal-close]'));
    expect('settings' in app.store.state).toBe(false);
    expect(app.update).not.toHaveBeenCalled();
  });
});

describe('розділи', () => {
  // другий розділ — лише для перевірки перемикання (справжній поки один)
  const OTHER = { id: 'other', titleKey: 'settings.title', body: () => '<p></p>', read: () => ({}) };
  const tab = id => $(`[data-settings-tab="${id}"]`);
  const panel = id => $(`[data-settings-panel="${id}"]`);
  const key = k => $('[role="tablist"]').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

  beforeEach(() => {
    setupDom();
    app = createTestApp();
    app.store.setProject(presetProject('wardrobe.komod'), 'wardrobe.komod');
    initSettings(app, [...SECTIONS, OTHER]);
    open();
  });

  it('ліворуч розділи, вибрано перший — «Кромка ДСП»; панель вибраного видима', () => {
    expect($$('[data-settings-tab]').map(b => b.textContent)).toEqual(['Кромка ДСП', 'Налаштування конфігуратора']);
    expect(tab('edges').getAttribute('aria-selected')).toBe('true');
    expect(panel('edges').hidden).toBe(false);
    expect(panel('other').hidden).toBe(true);
    expect(ref('modalForm').classList.contains('is-wide')).toBe(true);
  });

  it('клік по розділу показує його опції', () => {
    click(tab('other'));
    expect(tab('other').getAttribute('aria-selected')).toBe('true');
    expect(tab('edges').getAttribute('aria-selected')).toBe('false');
    expect(panel('other').hidden).toBe(false);
    expect(panel('edges').hidden).toBe(true);
  });

  it('стрілки перемикають розділи по колу', () => {
    key('ArrowDown');
    expect(panel('other').hidden).toBe(false);
    key('ArrowDown');
    expect(panel('edges').hidden).toBe(false);
  });

  it('зміни з прихованого розділу теж зберігаються', () => {
    typeInto($('[data-field="edgeVisible"]'), '0.8', 'change');
    click(tab('other'));
    save();
    expect(app.store.state.settings).toEqual({ edges: { visible: 0.8, hidden: 0 } });
  });

  it('повторне відкриття — на останньому розділі', () => {
    click(tab('other'));
    click($('button[data-modal-close]'));
    open();
    expect(panel('other').hidden).toBe(false);
  });
});
