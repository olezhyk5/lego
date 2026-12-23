// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { setupDom, createTestApp, ref, typeInto, click } from '../../test-dom.js';
import { createWardrobeForm } from './form.js';
import { initSettings } from '../../settings.js';
import { presetProject } from '../../../core/presets.js';
import { projectReport } from '../../../core/export.js';
import { $, $$ } from '../../../utils/dom.js';

let app, store, form;
const render = () => form.render(projectReport(store.state).L);
const sec = (i, sel) => $(`[data-section="${i}"] ${sel}`);

beforeEach(() => {
  setupDom();
  app = createTestApp();
  store = app.store;
  store.setProject(presetProject('wardrobe.wardrobe2'), 'wardrobe.wardrobe2');
  form = createWardrobeForm({ setup: ref('formSetup'), main: ref('formMain') }, app);
  initSettings(app, undefined, () => form.settingsSections());
  form.sync();
  render();
});

describe('форма шафи', () => {
  it('габарити й картки секцій і зон', () => {
    expect(ref('W').value).toBe('1200');
    expect($$('[data-section]')).toHaveLength(2);
    expect($$('[data-section="1"] [data-zone]')).toHaveLength(3);
    expect(sec(0, '').classList.contains('is-selected')).toBe(true);
  });

  it('кріплення полиць: за замовчуванням через одну, зберігається лише відмінне', () => {
    const zone = store.state.sections.flatMap(s => s.zones).find(z => z.type === 'shelves');
    const open = () => click($$('[title="Налаштування полиць"]')[0]);
    const selects = () => [...ref('modalBody').querySelectorAll('[data-field="mount"]')];
    const save = () => click(ref('modalSubmit'));

    open();
    // згори донизу: у списку останньою є нижня полиця (на тримачах)
    expect(selects()).toHaveLength(zone.count);
    expect(selects().at(-1).value).toBe('support');
    save();
    expect(zone.mounts).toBeUndefined();

    open();
    selects().at(-1).value = 'minifix';
    save();
    expect(zone.mounts[0]).toBe('minifix');
    expect(zone.mounts).toHaveLength(zone.count);
    expect(app.update).toHaveBeenLastCalledWith(false);

    open();
    expect(selects().at(-1).value).toBe('minifix');
    selects().at(-1).value = 'support';
    save();
    expect(zone.mounts).toBeUndefined();
  });

  it('колір штанги: хром за замовчуванням не записується', () => {
    const zone = store.state.sections.flatMap(s => s.zones).find(z => z.type === 'rod');
    const open = () => click($$('[title="Налаштування штанги"]')[0]);
    const select = () => ref('modalBody').querySelector('[data-field="rodColor"]');
    const save = () => click(ref('modalSubmit'));

    open();
    expect([...select().options].map(o => o.value)).toEqual(['white', 'black', 'chrome']);
    expect(select().value).toBe('chrome');
    expect([...select().options].map(o => o.textContent)).toEqual(['Білий', 'Чорний', 'Хром']);
    select().value = 'black';
    save();
    expect(zone.rodColor).toBe('black');
    expect(app.update).toHaveBeenLastCalledWith(false);

    open();
    expect(select().value).toBe('black');
    select().value = 'chrome';
    save();
    expect(zone.rodColor).toBeUndefined();
  });

  it('шестерня є в зонах «Полиці» й «Штанга», перед «Вище», і відкриває попап', () => {
    const zones = store.state.sections.flatMap(s => s.zones);
    expect($$('[data-act="zSettings"]')).toHaveLength(
      zones.filter(z => ['shelves', 'rod', 'pulloutRod'].includes(z.type)).length,
    );
    const btn = $$('[title="Налаштування полиць"]')[0];
    expect(btn.nextElementSibling.dataset.act).toBe('zUp');

    const before = structuredClone(store.state);
    click(btn);
    expect(ref('modal').open).toBe(true);
    expect(ref('modalTitle').textContent).toBe('Налаштування полиць');
    expect(btn.isConnected).toBe(true);
    expect(store.state).toEqual(before);
  });

  // попап «Налаштування» з розділами форми, як у createConfigurator
  const openSettings = id => {
    click(ref('settings'));
    click(ref('modalBody').querySelector(`[data-settings-tab="${id}"]`));
  };
  const field = sel => ref('modalBody').querySelector(sel);

  it('розділ «Двері»: є для шаф і пенала, немає для комода й тумби', () => {
    const visible = id => {
      store.setProject(presetProject(id), id);
      return form.settingsSections().some(s => s.id === 'doors');
    };
    expect(visible('wardrobe.wardrobe')).toBe(true);
    expect(visible('wardrobe.wardrobe2')).toBe(true);
    expect(visible('wardrobe.penal')).toBe(true);
    expect(visible('wardrobe.komod')).toBe(false);
    expect(visible('wardrobe.tumba')).toBe(false);
  });

  it('двері: три варіанти з іконками, без поля обрано «Без дверей», до «Зберегти» проєкт не змінюється', () => {
    const before = structuredClone(store.state);
    openSettings('doors');
    expect(ref('modal').open).toBe(true);
    const opts = [...ref('modalBody').querySelectorAll('[data-field="doors"]')];
    expect(opts.map(o => o.value)).toEqual(['none', 'sliding', 'hinged']);
    expect(opts.map(o => o.closest('label').textContent.trim())).toEqual([
      'Без дверей',
      'Розсувні двері',
      'Розпашні двері',
    ]);
    expect(opts.every(o => o.closest('label').querySelector('svg'))).toBe(true);
    expect(opts.find(o => o.checked).value).toBe('none');
    click(opts[2]);
    expect(store.state).toEqual(before);
    expect(app.update).not.toHaveBeenCalled();
  });

  it('двері: «Зберегти» записує тип у проєкт, update(false); повторне відкриття показує його', () => {
    openSettings('doors');
    click(field('[data-field="doors"][value="sliding"]'));
    click(ref('modalSubmit'));
    expect(store.state.doors).toBe('sliding');
    expect(app.update).toHaveBeenLastCalledWith(false);
    openSettings('doors');
    expect(field('[data-field="doors"]:checked').value).toBe('sliding');
  });

  it('тип розпашних дверей: список видно лише для розпашних', () => {
    openSettings('doors');
    const row = () => field('[data-hinged]');
    expect(row().hidden).toBe(true);
    click(field('[data-field="doors"][value="hinged"]'));
    expect(row().hidden).toBe(false);
    expect([...field('[data-field="hingedStyle"]').options].map(o => o.textContent)).toEqual([
      'Видимі боковини і кришка',
      'Приховані боковини і кришка',
    ]);
    click(field('[data-field="doors"][value="sliding"]'));
    expect(row().hidden).toBe(true);
  });

  it('тип розпашних дверей: типовий у проєкт не пишеться, «Видимі» — зберігається', () => {
    openSettings('doors');
    click(field('[data-field="doors"][value="hinged"]'));
    click(ref('modalSubmit'));
    expect(store.state.doors).toBe('hinged');
    expect(store.state).not.toHaveProperty('hingedStyle');
    openSettings('doors');
    expect(field('[data-field="hingedStyle"]').value).toBe('hidden');
    typeInto(field('[data-field="hingedStyle"]'), 'visible', 'change');
    click(ref('modalSubmit'));
    expect(store.state.hingedStyle).toBe('visible');
    openSettings('doors');
    expect(field('[data-field="hingedStyle"]').value).toBe('visible');
    typeInto(field('[data-field="hingedStyle"]'), 'hidden', 'change');
    click(ref('modalSubmit'));
    expect(store.state).not.toHaveProperty('hingedStyle');
  });

  it('цоколь: у сайдбарі його немає, у налаштуваннях — висота й опори з проєкту', () => {
    expect(ref('plinth')).toBeNull();
    expect(ref('baseLegs')).toBeNull();
    openSettings('plinth');
    expect(field('[data-field="plinth"]').value).toBe('100');
    expect(field('[data-field="baseLegs"]').checked).toBe(true); // wardrobe2 — на опорах
  });

  it('опори: на тумбі (цоколь 0) вмикання піднімає основу до 100; у проєкт — після «Зберегти»', () => {
    store.setProject(presetProject('wardrobe.tumba'), 'wardrobe.tumba');
    openSettings('plinth');
    click(field('[data-field="baseLegs"]'));
    expect(field('[data-field="plinth"]').value).toBe('100');
    expect(store.state.plinth).toBe(0);
    click(ref('modalSubmit'));
    expect(store.state).toMatchObject({ base: 'legs', plinth: 100 });

    // вимкнули — поля немає (= цоколь), висота лишається
    openSettings('plinth');
    click(field('[data-field="baseLegs"]'));
    click(ref('modalSubmit'));
    expect('base' in store.state).toBe(false);
    expect(store.state.plinth).toBe(100);
  });

  it('опори при достатній висоті: висота не змінюється', () => {
    openSettings('plinth');
    typeInto(field('[data-field="plinth"]'), '90');
    click(field('[data-field="baseLegs"]')); // вимкнути
    click(field('[data-field="baseLegs"]')); // увімкнути
    click(ref('modalSubmit'));
    expect(store.state.plinth).toBe(90);
  });

  it('«Зберегти» без змін не додає кришку й двері в проєкт', () => {
    const before = structuredClone(store.state);
    openSettings('top');
    click(ref('modalSubmit'));
    expect(store.state).toEqual(before);
  });

  it('кришка над боковинами: виступи показуються й зберігаються', () => {
    openSettings('top');
    expect(field('[data-overhang]').hidden).toBe(true);
    click(field('[data-field="topMount"][value="over"]'));
    expect(field('[data-overhang]').hidden).toBe(false);
    typeInto(field('[data-side="front"]'), '20');
    click(ref('modalSubmit'));
    expect(store.state.top).toEqual({
      mount: 'over',
      double: false,
      overhang: { back: 0, front: 20, left: 0, right: 0 },
    });
  });

  it('спільна верхня зона: вмикання забирає порожні зони, висота редагується, вимикання повертає їх', () => {
    const toggle = on => {
      ref('topZone').checked = on;
      ref('topZone').dispatchEvent(new Event('change', { bubbles: true }));
      expect(app.update).toHaveBeenLastCalledWith(true);
      render();
    };
    expect(ref('topZoneField').hidden).toBe(true);
    toggle(true);
    expect(store.state.topZone).toEqual({ height: 350 });
    expect(ref('topZoneField').hidden).toBe(false);
    expect(ref('topZoneHeight').value).toBe('350');
    expect($$('[data-section="0"] [data-zone]')).toHaveLength(1);

    typeInto(ref('topZoneHeight'), '420');
    expect(store.state.topZone.height).toBe(420);
    expect(app.update).toHaveBeenLastCalledWith(false);
    typeInto(ref('topZoneHeight'), ''); // порожнє поле проєкт не змінює
    expect(store.state.topZone.height).toBe(420);
    ref('topZoneHeight').dispatchEvent(new Event('change', { bubbles: true }));
    expect(ref('topZoneHeight').value).toBe('420');

    toggle(false);
    expect(store.state.topZone).toBeUndefined();
    expect(store.state.sections[0].zones[0]).toEqual({ type: 'empty', height: 420 });
  });

  it('спільна верхня зона: з однією секцією опції немає, але увімкнену можна вимкнути', () => {
    store.setProject(presetProject('wardrobe.penal'), 'wardrobe.penal');
    render();
    expect(ref('topZoneBox').hidden).toBe(true);
    store.state.topZone = { height: 400 };
    render();
    expect(ref('topZoneBox').hidden).toBe(false);
  });

  it('введення габариту → store, update(false)', () => {
    typeInto(ref('W'), '1300');
    expect(store.state.W).toBe(1300);
    expect(app.update).toHaveBeenLastCalledWith(false);
  });

  it('ширина секції: число або порожньо = auto', () => {
    typeInto(sec(1, '[data-field="secWidth"]'), '500');
    expect(store.state.sections[1].width).toBe(500);
    typeInto(sec(1, '[data-field="secWidth"]'), '');
    expect(store.state.sections[1].width).toBe('auto');
    expect(app.update).toHaveBeenLastCalledWith(false);
  });

  it('висота й кількість зони (кількість у межах 1…20)', () => {
    typeInto(sec(1, '[data-zone="1"] [data-field="zHeight"]'), '700');
    expect(store.state.sections[1].zones[1].height).toBe(700);
    typeInto(sec(1, '[data-zone="1"] [data-field="zCount"]'), '99');
    expect(store.state.sections[1].zones[1].count).toBe(20);
  });

  it('тип зони → шухляди з типовою кількістю, update(true)', () => {
    typeInto(sec(0, '[data-zone="0"] [data-field="zType"]'), 'drawers', 'change');
    expect(store.state.sections[0].zones[0]).toMatchObject({ type: 'drawers', count: 3 });
    expect(app.update).toHaveBeenLastCalledWith(true);
  });

  it('дії зі структурою: дублювати, додати й видалити зону, видалити секцію', () => {
    click(sec(0, '[data-act="secDup"]'));
    expect(store.state.sections).toHaveLength(3);
    expect(store.ui.sel).toBe(1);
    render();
    click(sec(2, '[data-act="zAdd"]'));
    expect(store.state.sections[2].zones).toHaveLength(4);
    render();
    click(sec(2, '[data-zone="3"] [data-act="zDel"]'));
    expect(store.state.sections[2].zones).toHaveLength(3);
    click(sec(2, '[data-act="secDel"]'));
    expect(store.state.sections).toHaveLength(2);
    expect(app.update).toHaveBeenLastCalledWith(true);
  });

  it('клік по секції вибирає її', () => {
    click($('[data-section="1"]'));
    expect(store.ui.sel).toBe(1);
    expect(sec(1, '').classList.contains('is-selected')).toBe(true);
  });

  it('згортання: перемикач невибраної секції лише вибирає розгорнуту й розгортає згорнуту', () => {
    const S = store.state.sections;
    const toggle = i => {
      click(sec(i, '[data-act="secToggle"]'));
      render(); // update замоканий — перемальовуємо самі
    };
    toggle(1); // невибрана розгорнута: лише вибирається
    expect(store.ui.sel).toBe(1);
    expect(store.ui.collapsed.has(S[1])).toBe(false);
    toggle(1); // вибрана: згортається
    expect(store.ui.collapsed.has(S[1])).toBe(true);
    click(sec(0, '')); // вибираємо іншу
    toggle(1); // невибрана згорнута: розгортається й вибирається
    expect(store.ui.sel).toBe(1);
    expect(store.ui.collapsed.has(S[1])).toBe(false);
  });
});
