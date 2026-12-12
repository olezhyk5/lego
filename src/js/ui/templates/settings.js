import { t, formatNumber } from '../../i18n/index.js';
import { EDGE_THICKNESSES } from '../../core/settings.js';
import { BACK_COLORS } from '../../core/common/back.js';

// Розмітка попапу «Налаштування конфігуратора»: ліворуч розділи (вкладки), праворуч опції вибраного розділу.
// Панелі всіх розділів рендеряться одразу, невибрані — hidden: зміни в кількох розділах зберігаються разом.

/**
 * Розділ налаштувань: id, ключ назви і вміст панелі за налаштуваннями проєкту (settingsOf).
 * @typedef {{ id: string, titleKey: string, body: (settings: import('../../core/settings.js').Settings) => string }} SettingsSection
 */

// Товщина кромки в списку: 0 — «Без кромки», інше — «0,4 мм» (дробові — з одним знаком)
const edgeOption = (v, selected) =>
  `<option value="${v}"${v === selected ? ' selected' : ''}>${
    v ? t('settings.edgeMm', { t: formatNumber(v, Number.isInteger(v) ? 0 : 1) }) : t('settings.edgeNone')
  }</option>`;

const edgeSelect = (field, key, value) => `<label class="field">${t(key)}
    <select class="select" data-field="${field}">${EDGE_THICKNESSES.map(v => edgeOption(v, value)).join('')}</select>
  </label>`;

// Розділ «Кромка ДСП»
export const edgesSettings = settings => `<div class="field-grid">
    ${edgeSelect('edgeVisible', 'settings.edgeVisible', settings.edges.visible)}
    ${edgeSelect('edgeHidden', 'settings.edgeHidden', settings.edges.hidden)}
  </div>
  <p class="hint">${t('settings.edgesHint')}</p>`;

// Розділ «Задня стінка»: чи є вона і її колір
export const backSettings = settings => `<label class="check">
    <input class="check__input" type="checkbox" data-field="backEnabled"${settings.back.enabled ? ' checked' : ''}>
    <span>${t('settings.backEnabled')}</span>
  </label>
  <div class="field-grid">
    <label class="field">${t('settings.backColor')}
      <select class="select" data-field="backColor">${BACK_COLORS.map(
        c => `<option value="${c}"${c === settings.back.color ? ' selected' : ''}>${t(`color.${c}`)}</option>`,
      ).join('')}</select>
    </label>
  </div>
  <p class="hint">${t('settings.backHint')}</p>`;

const tabId = (uid, id) => `${uid}-settings-tab-${id}`;
const panelId = (uid, id) => `${uid}-settings-${id}`;

/**
 * @param {string} uid префікс id екземпляра (ARIA)
 * @param {SettingsSection[]} sections
 * @param {import('../../core/settings.js').Settings} settings
 * @param {string} active id вибраного розділу
 */
export function settingsDialog(uid, sections, settings, active) {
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
        ${body(settings)}
      </section>`,
    )
    .join('');
  return `<div class="settings">
    <div class="settings__nav" role="tablist" aria-orientation="vertical" aria-label="${t('settings.sections')}">${tabs}</div>
    <div class="settings__content">${panels}</div>
  </div>`;
}
