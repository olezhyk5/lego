import { capitalize } from '../../utils/helpers.js';
import { t, formatNumber } from '../../i18n/index.js';
import { EDGE_THICKNESSES } from '../../core/settings.js';
import { BACK_COLORS } from '../../core/common/back.js';
import { RUNNERS } from '../../core/common/runners.js';
import { FRONT_COLORS } from '../../core/common/drawer-fronts.js';
import { OPENINGS } from '../../core/common/opening.js';
import { DRAWER_HANDLES } from '../../core/common/drawer-handles.js';

// Розмітка попапу «Налаштування конфігуратора»: ліворуч розділи (вкладки), праворуч опції вибраного розділу.
// Панелі всіх розділів рендеряться одразу, невибрані — hidden: зміни в кількох розділах зберігаються разом.

/**
 * Розділ налаштувань: id, ключ назви і вміст панелі за налаштуваннями проєкту (settingsOf).
 * view — стан перегляду екземпляра, що не входить у проєкт (підсвітка кромки).
 * Спільні розділи мають read(body) — свою частину settings; розділи типу меблів — save(body), що пише в поля проєкту.
 * @typedef {{
 *   id: string,
 *   titleKey: string,
 *   body: (settings: import('../../core/settings.js').Settings, view: SettingsView) => string,
 *   onOpen?: (body: HTMLElement) => void,
 *   read?: (body: HTMLElement) => object,
 *   save?: (body: HTMLElement) => void,
 * }} SettingsSection
 */

/** @typedef {{ edgeHighlight: boolean }} SettingsView */

// Товщина кромки в списку: 0 — «Без кромки», інше — «0,4 мм» (дробові — з одним знаком)
const edgeOption = (v, selected) =>
  `<option value="${v}"${v === selected ? ' selected' : ''}>${
    v ? t('settings.edgeMm', { t: formatNumber(v, Number.isInteger(v) ? 0 : 1) }) : t('settings.edgeNone')
  }</option>`;

const edgeSelect = (field, key, value) => `<label class="field">${t(key)}
    <select class="select" data-field="${field}">${EDGE_THICKNESSES.map(v => edgeOption(v, value)).join('')}</select>
  </label>`;

// Легенда підсвітки кромки: кольори смужок у 3D (viewer/materials.js, EDGE_MARK_COLORS)
const edgeLegend = on => `<ul class="edge-legend" data-edge-legend${on ? '' : ' hidden'}>
    <li class="edge-legend__item"><span class="edge-legend__swatch edge-legend__swatch--visible"></span>${t('settings.edgeVisible')}</li>
    <li class="edge-legend__item"><span class="edge-legend__swatch edge-legend__swatch--hidden"></span>${t('settings.edgeHidden')}</li>
  </ul>`;

// Розділ «Кромка ДСП»; чекбокс підсвітки — режим перегляду: діє одразу, у проєкт не потрапляє
export const edgesSettings = (settings, view) => `<div class="field-grid">
    ${edgeSelect('edgeVisible', 'settings.edgeVisible', settings.edges.visible)}
    ${edgeSelect('edgeHidden', 'settings.edgeHidden', settings.edges.hidden)}
  </div>
  <p class="hint">${t('settings.edgesHint')}</p>
  <label class="check edge-legend__toggle">
    <input class="check__input" type="checkbox" data-field="edgeHighlight"${view.edgeHighlight ? ' checked' : ''}>
    <span>${t('settings.edgeHighlight')}</span>
  </label>
  ${edgeLegend(view.edgeHighlight)}
  <p class="hint">${t('settings.edgeHighlightHint')}</p>`;

// Розділ «Задня стінка»: чи є вона і її колір
export const backSettings = settings => `<label class="check">
    <input class="check__input" type="checkbox" data-field="backEnabled"${settings.back.enabled ? ' checked' : ''}>
    <span>${t('settings.backEnabled')}</span>
  </label>
  <div class="field-grid">
    <label class="field">${t('settings.backColor')}
      <select class="select" data-field="backColor">${BACK_COLORS.map(
        c =>
          `<option value="${c}"${c === settings.back.color ? ' selected' : ''}>${capitalize(t(`color.${c}`))}</option>`,
      ).join('')}</select>
    </label>
  </div>
  <p class="hint">${t('settings.backHint')}</p>`;

// Розділ «Боковини»: чи видима кожна боковина виробу
const sideCheck = (field, key, on) => `<label class="check">
    <input class="check__input" type="checkbox" data-field="${field}"${on ? ' checked' : ''}>
    <span>${t(key)}</span>
  </label>`;

export const sidesSettings = settings => `${sideCheck('sideLeft', 'settings.sideLeft', settings.sides.left)}
  ${sideCheck('sideRight', 'settings.sideRight', settings.sides.right)}
  <p class="hint">${t('settings.sidesHint')}</p>`;

// Розділ «Шухляди»: модель направляючих, колір фасадів і ручки
export const drawersSettings = settings => `<div class="field-grid">
    <label class="field">${t('settings.runner')}
      <select class="select" data-field="runner">${RUNNERS.map(
        id => `<option value="${id}"${id === settings.drawers.runner ? ' selected' : ''}>${t(`runner.${id}`)}</option>`,
      ).join('')}</select>
    </label>
  </div>
  <p class="hint">${t('settings.runnerHint')}</p>
  <div class="field-grid">
    <label class="field">${t('settings.frontColor')}
      <select class="select" data-field="frontColor">${FRONT_COLORS.map(
        c =>
          `<option value="${c}"${c === settings.drawers.front ? ' selected' : ''}>${capitalize(t(`color.${c}`))}</option>`,
      ).join('')}</select>
    </label>
  </div>
  <div class="field-grid">
    <label class="field">${t('settings.drawerHandle')}
      <select class="select" data-field="drawerHandle">${DRAWER_HANDLES.map(
        id =>
          `<option value="${id}"${id === settings.drawers.handle ? ' selected' : ''}>${t(`drawerHandle.${id}`)}</option>`,
      ).join('')}</select>
    </label>
  </div>
  <p class="hint">${t('settings.drawerHandleHint')}</p>`;

// Відкривання в розділі «Двері»: ручки чи push-to-open для всіх дверей
export const openingSettings = settings => `<div class="field-grid">
    <label class="field">${t('settings.openingType')}
      <select class="select" data-field="openingType">${OPENINGS.map(
        id =>
          `<option value="${id}"${id === settings.opening.type ? ' selected' : ''}>${t(`openingType.${id}`)}</option>`,
      ).join('')}</select>
    </label>
  </div>
  <p class="hint">${t('settings.openingHint')}</p>`;

// Розділ «Цоколь» (ui/plinth-settings.js): висота основи, втоплення планки й регульовані опори
export const plinthSettingsForm = ({ height, setback, legs, split }, max, legsRange) => `<div class="field-grid">
    <label class="field">${t('plinthSettings.height')}
      <input class="input" type="number" inputmode="numeric" min="0" max="${max.height}" data-field="plinth" value="${height}">
    </label>
    <label class="field">${t('plinthSettings.setback')}
      <input class="input" type="number" inputmode="numeric" min="0" max="${max.setback}" data-field="plinthSetback" value="${setback}">
    </label>
  </div>
  <label class="check">
    <input class="check__input" type="checkbox" data-field="baseLegs"${legs ? ' checked' : ''}>
    <span>${t('plinthSettings.legs')}</span>
  </label>
  <p class="hint" data-legs-hint hidden>${t('plinthSettings.legsHint', legsRange)}</p>${
    split ? `\n  <p class="hint">${t('plinthSettings.splitHint', { max: split })}</p>` : ''
  }`;

const tabId = (uid, id) => `${uid}-settings-tab-${id}`;
const panelId = (uid, id) => `${uid}-settings-${id}`;

/**
 * @param {string} uid префікс id екземпляра (ARIA)
 * @param {SettingsSection[]} sections
 * @param {import('../../core/settings.js').Settings} settings
 * @param {string} active id вибраного розділу
 * @param {SettingsView} view
 */
export function settingsDialog(uid, sections, settings, active, view) {
  const tabs = sections
    .map(({ id, titleKey }) => {
      const on = id === active;
      return `<button type="button" role="tab" class="settings__tab${on ? ' is-selected' : ''}" id="${tabId(uid, id)}"
        aria-controls="${panelId(uid, id)}" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-settings-tab="${id}">${t(titleKey)}</button>`;
    })
    .join('');
  const panels = sections
    .map(
      ({ id, titleKey, body }) => `<section class="settings__panel" role="tabpanel" id="${panelId(uid, id)}"
        aria-labelledby="${tabId(uid, id)}" data-settings-panel="${id}"${id === active ? '' : ' hidden'}>
        <h3 class="settings__title">${t(titleKey)}</h3>
        ${body(settings, view)}
      </section>`,
    )
    .join('');
  return `<div class="settings">
    <div class="settings__nav" role="tablist" aria-orientation="vertical" aria-label="${t('settings.sections')}">${tabs}</div>
    <div class="settings__content">${panels}</div>
  </div>`;
}
