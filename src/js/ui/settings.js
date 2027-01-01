import { settingsOf, compactSettings } from '../core/settings.js';
import { t } from '../i18n/index.js';
import {
  settingsDialog,
  edgesSettings,
  backSettings,
  sidesSettings,
  drawersSettings,
  openingSettings,
} from './templates/settings.js';

// Попап «Налаштування конфігуратора» (кнопка в тулбарі): ліворуч розділи, праворуч опції розділу.
// Налаштування — частина проєкту (поле settings, core/settings.js): зберігаються з ним у файл і сховище.
// Після спільних розділів — розділи типу меблів (кришка й двері шафи), їх дає поточна форма.
// Вибір — чернетка: у проєкт потрапляє лише після «Зберегти», разом з усіх розділів; значення за замовчуванням — поля немає.

const fieldOf = (body, field) => body.querySelector(`[data-field="${field}"]`);
const fieldValue = (body, field) => Number(fieldOf(body, field).value);

// Спільні розділи по порядку. Новий розділ: шаблон у ui/templates/settings.js, поле в core/settings.js і рядок тут;
// read(body) повертає свою частину налаштувань.
export const SECTIONS = [
  {
    id: 'edges',
    titleKey: 'settings.edges',
    body: edgesSettings,
    read: body => ({ edges: { visible: fieldValue(body, 'edgeVisible'), hidden: fieldValue(body, 'edgeHidden') } }),
  },
  {
    id: 'back',
    titleKey: 'settings.back',
    body: backSettings,
    read: body => ({
      back: { enabled: fieldOf(body, 'backEnabled').checked, color: fieldOf(body, 'backColor').value },
    }),
  },
  {
    id: 'sides',
    titleKey: 'settings.sides',
    body: sidesSettings,
    read: body => ({ sides: { left: fieldOf(body, 'sideLeft').checked, right: fieldOf(body, 'sideRight').checked } }),
  },
  {
    id: 'drawers',
    titleKey: 'settings.drawers',
    body: drawersSettings,
    read: body => ({
      drawers: {
        runner: fieldOf(body, 'runner').value,
        front: fieldOf(body, 'frontColor').value,
        handle: fieldOf(body, 'drawerHandle').value,
      },
    }),
  },
  {
    // тип меблів може мати свій розділ «Двері» — тоді відкривання показується в ньому (withTypeSections)
    id: 'doors',
    titleKey: 'settings.doors',
    body: openingSettings,
    read: body => ({ opening: { type: fieldOf(body, 'openingType').value } }),
  },
];

// Розділи попапу: спільні, далі — типу меблів. Розділ типу з id спільного зливається з ним в один на місці
// типового: спочатку опції типу (пише save), під ними спільні (читає read).
function withTypeSections(common, typed) {
  const merged = typed.map(own => {
    const base = common.find(s => s.id === own.id);
    if (!base) return own;
    return {
      ...base,
      ...own,
      body: (settings, view) => own.body(settings, view) + base.body(settings, view),
      onOpen: body => {
        own.onOpen?.(body);
        base.onOpen?.(body);
      },
    };
  });
  return [...common.filter(s => !typed.some(own => own.id === s.id)), ...merged];
}

// Показати розділ id: вкладка вибрана, її панель видима, решта схована
function selectSection(body, id, focus = false) {
  body.querySelectorAll('[data-settings-tab]').forEach(tab => {
    const on = tab.dataset.settingsTab === id;
    tab.classList.toggle('is-selected', on);
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  });
  body.querySelectorAll('[data-settings-panel]').forEach(panel => {
    panel.hidden = panel.dataset.settingsPanel !== id;
  });
}

// Клавіатура у списку розділів (ARIA tabs): стрілки — сусідній розділ по колу, Home / End — крайні
const KEY_STEP = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/**
 * @param {import('./app.js').App} app
 * @param {import('./templates/settings.js').SettingsSection[]} [common] спільні розділи (інші — лише в тестах)
 * @param {() => import('./templates/settings.js').SettingsSection[]} [typeSections] розділи поточного типу меблів
 */
export function initSettings(
  { store, ref, update, openModal, uid, setEdgeHighlight },
  common = SECTIONS,
  typeSections = () => [],
) {
  // розділи відкритого попапу
  let sections = common;
  // останній відкритий розділ — поки живе екземпляр
  let active = common[0].id;

  function onOpen(body) {
    // підсвітка кромки — режим перегляду: діє одразу, без «Зберегти»
    body.addEventListener('change', e => {
      if (!e.target.matches('[data-field="edgeHighlight"]')) return;
      setEdgeHighlight(e.target.checked);
      const legend = body.querySelector('[data-edge-legend]');
      if (legend) legend.hidden = !e.target.checked;
    });
    body.querySelector('[role="tablist"]').addEventListener('click', e => {
      const tab = e.target.closest('[data-settings-tab]');
      if (!tab) return;
      active = tab.dataset.settingsTab;
      selectSection(body, active);
    });
    body.querySelector('[role="tablist"]').addEventListener('keydown', e => {
      const i = sections.findIndex(s => s.id === active);
      const n = sections.length;
      const next =
        e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key in KEY_STEP ? (i + KEY_STEP[e.key] + n) % n : -1;
      if (next < 0) return;
      e.preventDefault();
      active = sections[next].id;
      selectSection(body, active, true);
    });
    sections.forEach(s => s.onOpen?.(body));
  }

  ref('settings').addEventListener('click', () => {
    sections = withTypeSections(common, typeSections());
    // розділу вже може не бути (інший тип чи пресет)
    if (!sections.some(s => s.id === active)) active = sections[0].id;
    openModal({
      title: t('settings.title'),
      body: settingsDialog(uid, sections, settingsOf(store.state), active, { edgeHighlight: store.edgeHighlight }),
      wide: true,
      onOpen,
      onSave: body => {
        const settings = compactSettings(Object.assign({}, ...sections.map(s => s.read?.(body))));
        if (settings) store.state.settings = settings;
        else delete store.state.settings;
        sections.forEach(s => s.save?.(body));
        // структура сайдбару не змінюється; update перераховує звіт і зберігає проєкт
        update(false);
      },
    });
    // на вузькому екрані список розділів прокручується: вибраний має бути видно
    ref('modalBody').querySelector('[aria-selected="true"]').scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  });
}
