// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createConfigurator } from './configurator.js';
import { memoryStorage } from '../core/storage.js';
import { presetProject } from '../core/presets.js';
import { getType, hasType } from '../core/registry.js';
import { getForm } from '../ui/forms.js';
import { createWardrobeForm } from '../ui/types/wardrobe/form.js';
import { setLocale, getLocale } from '../i18n/index.js';
import { typeInto, click } from '../ui/test-dom.js';

// У jsdom немає WebGL: в'юер не створюється (показується заглушка), решта екземпляра працює.

function polyfillDialog() {
  const proto = window.HTMLDialogElement.prototype;
  if (proto.showModal) return;
  proto.showModal = function () {
    this.open = true;
  };
  proto.close = function () {
    this.open = false;
  };
}

const ref = (root, name) => root.querySelector(`[data-ref="${name}"]`);
const instances = [];
function mount(options = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const inst = createConfigurator(root, { storage: false, ...options });
  instances.push(inst);
  return { root, inst };
}

beforeEach(() => {
  polyfillDialog();
  vi.spyOn(console, 'error').mockImplementation(() => {}); // three: «Error creating WebGL context»
  localStorage.clear();
  document.body.innerHTML = '';
});
afterEach(() => {
  instances.splice(0).forEach(inst => inst.destroy());
  setLocale('uk');
  vi.restoreAllMocks();
});

describe('createConfigurator', () => {
  it('малює розмітку в root: пресети, форму, звіт, заглушку без WebGL', () => {
    const { root } = mount();
    expect(root.querySelectorAll('[data-preset]').length).toBeGreaterThan(0);
    expect(ref(root, 'W').value).toBe('1800'); // пресет за замовчуванням — шафа 1800 мм
    expect(root.querySelectorAll('[data-section]')).toHaveLength(3);
    expect(ref(root, 'tP').querySelectorAll('tr').length).toBeGreaterThan(1);
    expect(ref(root, 'nogl').classList.contains('is-visible')).toBe(true);
    expect(root.lang).toBe('uk');
  });

  it('без root або вдруге в той самий root — помилка', () => {
    expect(() => createConfigurator(null)).toThrow();
    const { root } = mount();
    expect(() => createConfigurator(root, { storage: false })).toThrow();
  });

  it('два екземпляри незалежні: стан, вибір пресета, id', () => {
    const a = mount();
    const b = mount();
    typeInto(ref(a.root, 'W'), '1300');
    click(b.root.querySelector('[data-preset="wardrobe.komod"]'));
    expect(ref(a.root, 'W').value).toBe('1300');
    expect(ref(b.root, 'W').value).toBe('1000'); // комод
    // вибраний пресет лишається підсвіченим і після змін
    expect(a.root.querySelector('[aria-pressed="true"]').dataset.preset).toBe('wardrobe.wardrobe');
    expect(b.root.querySelector('[aria-pressed="true"]').dataset.preset).toBe('wardrobe.komod');
    const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('попап відкривається лише у своєму екземплярі', () => {
    const a = mount();
    const b = mount();
    click(ref(a.root, 'settings'));
    expect(ref(a.root, 'modal').open).toBe(true);
    expect(ref(b.root, 'modal').open).toBeFalsy();
  });

  it('destroy очищає root і дозволяє створити екземпляр знову', () => {
    const { root, inst } = mount();
    inst.destroy();
    expect(root.innerHTML).toBe('');
    expect(root.hasAttribute('lang')).toBe(false);
    inst.destroy(); // повторно — без помилок
    const again = createConfigurator(root, { storage: false });
    instances.push(again);
    expect(ref(root, 'W').value).toBe('1800');
  });
});

describe('отвори в 3D', () => {
  const toggle = (root, name, on) => {
    const box = ref(root, name);
    box.checked = on;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('чекбокс «Отвори» вмикає прозорий режим, вимкнення повертає вибір користувача', () => {
    const { root } = mount();
    toggle(root, 'holes', true);
    expect(ref(root, 'transparent').checked).toBe(true);
    toggle(root, 'holes', false);
    expect(ref(root, 'transparent').checked).toBe(false);

    toggle(root, 'transparent', true);
    toggle(root, 'holes', true);
    toggle(root, 'holes', false);
    expect(ref(root, 'transparent').checked).toBe(true); // користувач сам увімкнув прозорий режим
  });

  it('поки отвори показано, прозорий режим не вимикається', () => {
    const { root } = mount();
    toggle(root, 'holes', true);
    toggle(root, 'transparent', false);
    expect(ref(root, 'transparent').checked).toBe(true);
    toggle(root, 'holes', false);
    expect(ref(root, 'transparent').checked).toBe(false);
  });

  it('зняття прозорого режиму вимикає підсвітку кромки', () => {
    const { root } = mount();
    const highlight = () => root.querySelector('[data-field="edgeHighlight"]');
    click(ref(root, 'settings'));
    highlight().checked = true;
    highlight().dispatchEvent(new Event('change', { bubbles: true }));
    expect(ref(root, 'transparent').checked).toBe(true);

    toggle(root, 'transparent', false);
    expect(ref(root, 'transparent').checked).toBe(false);
    click(ref(root, 'settings'));
    expect(highlight().checked).toBe(false);
  });
});

describe('сховище', () => {
  it('за замовчуванням — localStorage (lego-project, lego-preset), і проєкт відновлюється', () => {
    const { root } = mount({ storage: undefined });
    typeInto(ref(root, 'W'), '1300');
    expect(JSON.parse(localStorage.getItem('lego-project')).W).toBe(1300);
    expect(JSON.parse(localStorage.getItem('lego-preset'))).toBe('wardrobe.wardrobe');
    const other = mount({ storage: undefined });
    expect(ref(other.root, 'W').value).toBe('1300');
  });

  it('storage: false — у localStorage нічого не пишеться', () => {
    const { root } = mount();
    typeInto(ref(root, 'W'), '1300');
    expect(localStorage.length).toBe(0);
  });

  it('свій адаптер: проєкт і мова читаються й пишуться через нього', () => {
    const storage = memoryStorage();
    storage.set('project', JSON.stringify(presetProject('wardrobe.komod')));
    const set = vi.spyOn(storage, 'set');
    const { root } = mount({ storage });
    expect(ref(root, 'W').value).toBe('1000');
    typeInto(ref(root, 'locale'), 'en', 'change');
    expect(set).toHaveBeenCalledWith('locale', 'en');
    expect(localStorage.length).toBe(0);
  });
});

describe('мова', () => {
  it('opція locale, якщо збереженої немає; onLocaleChange — після старту й після зміни', () => {
    const onLocaleChange = vi.fn();
    const { root } = mount({ locale: 'en', onLocaleChange });
    expect(getLocale()).toBe('en');
    expect(ref(root, 'saveJson').textContent).toBe('Save');
    expect(onLocaleChange).toHaveBeenLastCalledWith('en', expect.any(Function));
    expect(onLocaleChange.mock.lastCall[1]('app.title')).toBe('Furniture builder');
    typeInto(ref(root, 'locale'), 'uk', 'change');
    expect(onLocaleChange).toHaveBeenLastCalledWith('uk', expect.any(Function));
  });

  it('збережена мова важливіша за опцію locale', () => {
    const storage = memoryStorage();
    storage.set('locale', 'uk');
    mount({ storage, locale: 'en' });
    expect(getLocale()).toBe('uk');
  });

  it('зміна мови в одному екземплярі перекладає й інші', () => {
    const a = mount();
    const b = mount();
    typeInto(ref(a.root, 'locale'), 'en', 'change');
    expect(ref(b.root, 'saveJson').textContent).toBe('Save');
    expect(ref(b.root, 'locale').value).toBe('en');
    expect(b.root.lang).toBe('en');
  });
});

describe('опція ui', () => {
  it('вимкнені частини не малюються, решта працює', () => {
    const { root } = mount({ ui: { presets: false, export: false, files: false, locale: false } });
    ['presets', 'png', 'saveJson', 'loadJson', 'fileIn', 'locale'].forEach(name =>
      expect(ref(root, name), name).toBe(null),
    );
    expect(ref(root, 'resetView')).not.toBe(null);
    typeInto(ref(root, 'W'), '1300');
    expect(ref(root, 'W').value).toBe('1300');
  });
});

describe('типи меблів ззовні', () => {
  // Тип поза core/types/: модуль шафи під іншим id, зі своїми назвами в словнику
  const shelf = {
    ...getType('wardrobe'),
    id: 'shelf',
    presets: { small: { data: getType('wardrobe').presets.komod.data } },
    defaultPreset: 'small',
  };

  it('опція types реєструє тип і форму; пресети типу з’являються в сайдбарі', () => {
    const { root } = mount({
      types: [{ type: shelf, form: createWardrobeForm }],
      messages: { uk: { type: { shelf: 'Стелаж' }, preset: { shelf: { small: 'Малий' } } } },
    });
    expect(hasType('shelf')).toBe(true);
    expect(getForm('shelf')).toBe(createWardrobeForm);
    const btn = root.querySelector('[data-preset="shelf.small"]');
    expect(btn.textContent).toBe('Малий');
    click(btn);
    expect(ref(root, 'W').value).toBe('1000');
    // повторна реєстрація того самого типу — без помилки, інший тип з тим самим id — помилка
    expect(() => mount({ types: [{ type: shelf, form: createWardrobeForm }] })).not.toThrow();
    expect(() => mount({ types: [{ type: { ...shelf }, form: createWardrobeForm }] })).toThrow();
  });
});

describe('вбудовування в окремі блоки: presets, preset, project, storageKey', () => {
  it('presets: лише вказані пресети, один тип — без заголовків груп; стартує з першого', () => {
    const { root } = mount({ presets: ['wardrobe.komod', 'wardrobe.tumba'] });
    expect([...root.querySelectorAll('[data-preset]')].map(b => b.dataset.preset)).toEqual([
      'wardrobe.komod',
      'wardrobe.tumba',
    ]);
    expect(ref(root, 'presets').querySelector('h3')).toBeNull(); // заголовки груп типів
    expect(ref(root, 'W').value).toBe('1000'); // комод
  });

  it('presets: тип — усі його пресети; preset задає стартовий', () => {
    const { root } = mount({ presets: ['kitchen'], preset: 'kitchen.base60' });
    const ids = [...root.querySelectorAll('[data-preset]')].map(b => b.dataset.preset);
    expect(ids.every(id => id.startsWith('kitchen.'))).toBe(true);
    expect(root.querySelector('[aria-pressed="true"]').dataset.preset).toBe('kitchen.base60');
  });

  it('project — стартовий проєкт', () => {
    const { root } = mount({ project: { ...presetProject('wardrobe.komod'), W: 1234 } });
    expect(ref(root, 'W').value).toBe('1234');
  });

  it('невідомий пресет в опції presets — помилка', () => {
    const root = document.createElement('div');
    expect(() => createConfigurator(root, { storage: false, presets: ['sofa'] })).toThrow();
    expect(root.innerHTML).toBe('');
  });

  it('storageKey: свої ключі в localStorage, блоки не перезаписують один одного', () => {
    const a = mount({ storage: undefined, storageKey: 'komod', presets: ['wardrobe.komod'] });
    const b = mount({ storage: undefined, presets: ['kitchen'] });
    typeInto(ref(a.root, 'W'), '1100');
    expect(JSON.parse(localStorage.getItem('komod-project')).W).toBe(1100);
    expect(JSON.parse(localStorage.getItem('lego-project')).type).toBe('kitchen');
    expect(ref(b.root, 'H').value).toBe('720');
    // наступне відкриття блоку бере свій проєкт
    expect(ref(mount({ storage: undefined, storageKey: 'komod' }).root, 'W').value).toBe('1100');
  });
});

describe('ліміт висоти шафи', () => {
  it('введене понад 2700 зменшується з попередженням', () => {
    const { root, inst } = mount();
    typeInto(ref(root, 'H'), '3000');
    expect(inst.getProject().H).toBe(2700);
    expect(ref(root, 'H').value).toBe('2700');
    expect(ref(root, 'toast').textContent).toBe('Максимальна висота — 2700 мм, значення зменшено');
  });

  it('те саме для проєкту, відкритого ззовні', () => {
    const { inst } = mount();
    expect(inst.loadProject({ ...inst.getProject(), H: 2900 })).toEqual({ ok: true });
    expect(inst.getProject().H).toBe(2700);
  });
});

describe('ліміт ширини секції', () => {
  it('введене понад 1000 зменшується з попередженням', () => {
    const { root, inst } = mount();
    const input = () => root.querySelector('[data-field="secWidth"]');
    const field = input();
    typeInto(field, '1500');
    expect(inst.getProject().sections[0].width).toBe(1000);
    expect(input()).toBe(field); // форма не перемальовується, фокус лишається
    expect(field.value).toBe('1000');
    expect(ref(root, 'toast').textContent).toContain('Максимальна ширина секції — 1000 мм');
  });
});
