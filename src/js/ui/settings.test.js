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
    expect(app.store.state.settings).toEqual({
      edges: { visible: 1, hidden: 0.4 },
      back: { enabled: true, color: 'white' },
      sides: { left: true, right: true },
      drawers: { runner: 'quadroV6', front: 'carcass' },
      opening: { type: 'handle' },
    });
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

  it('задня стінка: за замовчуванням є, біла; кольори — білий і в колір корпусу', () => {
    open();
    expect($('[data-field="backEnabled"]').checked).toBe(true);
    expect($('[data-field="backColor"]').value).toBe('white');
    expect($$('[data-field="backColor"] option').map(o => o.textContent)).toEqual(['Білий', 'У колір корпусу']);
  });

  it('задня стінка: прибрати й вибрати колір → settings.back', () => {
    open();
    click($('[data-field="backEnabled"]'));
    typeInto($('[data-field="backColor"]'), 'carcass', 'change');
    save();
    expect(app.store.state.settings).toEqual({
      edges: { visible: 1, hidden: 0 },
      back: { enabled: false, color: 'carcass' },
      sides: { left: true, right: true },
      drawers: { runner: 'quadroV6', front: 'carcass' },
      opening: { type: 'handle' },
    });
  });

  it('шухляди: за замовчуванням Hettich Quadro V6, вибір → settings.drawers', () => {
    open();
    expect($('[data-field="runner"]').value).toBe('quadroV6');
    expect($$('[data-field="runner"] option').map(o => o.textContent)).toEqual([
      'GTV Versalite Plus',
      'Hettich Quadro V6 EB 23',
    ]);
    typeInto($('[data-field="runner"]'), 'versalitePlus', 'change');
    save();
    expect(app.store.state.settings.drawers).toEqual({ runner: 'versalitePlus', front: 'carcass' });
  });

  it('боковини: за замовчуванням обидві видимі', () => {
    open();
    expect($('[data-field="sideLeft"]').checked).toBe(true);
    expect($('[data-field="sideRight"]').checked).toBe(true);
  });

  it('боковини: ліва невидима → settings.sides', () => {
    open();
    click($('[data-field="sideLeft"]'));
    save();
    expect(app.store.state.settings).toEqual({
      edges: { visible: 1, hidden: 0 },
      back: { enabled: true, color: 'white' },
      sides: { left: false, right: true },
      drawers: { runner: 'quadroV6', front: 'carcass' },
      opening: { type: 'handle' },
    });
  });

  it('збережені налаштування задньої стінки показуються в попапі', () => {
    app.store.state.settings = { back: { enabled: false, color: 'carcass' } };
    open();
    expect($('[data-field="backEnabled"]').checked).toBe(false);
    expect($('[data-field="backColor"]').value).toBe('carcass');
  });
});

describe('розділи', () => {
  const tab = id => $(`[data-settings-tab="${id}"]`);
  const panel = id => $(`[data-settings-panel="${id}"]`);
  const key = k => $('[role="tablist"]').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

  beforeEach(() => {
    setupDom();
    app = createTestApp();
    app.store.setProject(presetProject('wardrobe.komod'), 'wardrobe.komod');
    initSettings(app, SECTIONS);
    open();
  });

  it('ліворуч розділи, вибрано перший — «Кромка ДСП»; панель вибраного видима', () => {
    // «Цоколь» — не спільний розділ: його дають форми шафи й стелажа
    expect($$('[data-settings-tab]').map(b => b.textContent)).toEqual([
      'Кромка ДСП',
      'Задня стінка',
      'Боковини',
      'Шухляди',
      'Двері',
    ]);
    expect(tab('edges').getAttribute('aria-selected')).toBe('true');
    expect(panel('edges').hidden).toBe(false);
    expect(panel('back').hidden).toBe(true);
    expect(ref('modalForm').classList.contains('is-wide')).toBe(true);
  });

  it('клік по розділу показує його опції', () => {
    click(tab('back'));
    expect(tab('back').getAttribute('aria-selected')).toBe('true');
    expect(tab('edges').getAttribute('aria-selected')).toBe('false');
    expect(panel('back').hidden).toBe(false);
    expect(panel('edges').hidden).toBe(true);
  });

  it('стрілки перемикають розділи по колу', () => {
    key('ArrowDown');
    expect(panel('back').hidden).toBe(false);
    key('ArrowDown');
    expect(panel('sides').hidden).toBe(false);
    key('ArrowDown');
    expect(panel('drawers').hidden).toBe(false);
    key('ArrowDown');
    expect(panel('doors').hidden).toBe(false);
    key('ArrowDown');
    expect(panel('edges').hidden).toBe(false);
  });

  it('зміни з прихованого розділу теж зберігаються', () => {
    typeInto($('[data-field="edgeVisible"]'), '0.8', 'change');
    click(tab('back'));
    save();
    expect(app.store.state.settings).toEqual({
      edges: { visible: 0.8, hidden: 0 },
      back: { enabled: true, color: 'white' },
      sides: { left: true, right: true },
      drawers: { runner: 'quadroV6', front: 'carcass' },
      opening: { type: 'handle' },
    });
  });

  it('повторне відкриття — на останньому розділі', () => {
    click(tab('back'));
    click($('button[data-modal-close]'));
    open();
    expect(panel('back').hidden).toBe(false);
  });
});

describe('розділ типу з id спільного', () => {
  const own = {
    id: 'doors',
    titleKey: 'settings.doors',
    body: () => '<input data-field="own">',
    save: body => (app.store.state.doors = body.querySelector('[data-field="own"]').value),
  };

  it('одна вкладка: опції типу й відкривання, зберігаються обидва', () => {
    setupDom();
    app = createTestApp();
    app.store.setProject(presetProject('wardrobe.komod'), 'wardrobe.komod');
    initSettings(app, SECTIONS, () => [own]);
    open();
    expect($$('[data-settings-tab="doors"]')).toHaveLength(1);
    expect($$('[data-settings-panel="doors"] [data-field]').map(el => el.dataset.field)).toEqual([
      'own',
      'openingType',
    ]);
    typeInto($('[data-field="own"]'), 'hinged');
    typeInto($('[data-field="openingType"]'), 'push', 'change');
    save();
    expect(app.store.state.doors).toBe('hinged');
    expect(app.store.state.settings.opening).toEqual({ type: 'push' });
  });
});

describe('підсвітка кромки', () => {
  it('чекбокс діє одразу, без «Зберегти», і показує легенду кольорів', () => {
    open();
    const box = $('[data-field="edgeHighlight"]');
    expect(box.checked).toBe(false);
    expect($('[data-edge-legend]').hidden).toBe(true);
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(app.setEdgeHighlight).toHaveBeenCalledWith(true);
    expect($('[data-edge-legend]').hidden).toBe(false);
    expect(app.store.state.settings).toBeUndefined(); // у проєкт не потрапляє
  });

  it('відкритий попап показує поточний стан підсвітки', () => {
    app.store.edgeHighlight = true;
    open();
    expect($('[data-field="edgeHighlight"]').checked).toBe(true);
    expect($('[data-edge-legend]').hidden).toBe(false);
  });
});
