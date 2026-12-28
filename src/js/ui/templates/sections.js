import { t } from '../../i18n/index.js';
import { isAuto, round } from '../../utils/helpers.js';
import { COPY_ICON, iconBtn, zoneSettingsBtn, calcMm, GEAR_ICON } from '../templates.js';

// Картки секцій із зонами (шафа, стелаж): спільна розмітка для форм типів. Обробники — ui/sections.js.

// Короткий підсумок у заголовку згорнутої секції
export const sectionSummary = lc => t('section.summary', { w: round(lc.w), n: lc.zones.length });

function zoneRow(z, i, j, lz, total, { zoneTypes, countable, zoneSettings }) {
  const opts = zoneTypes
    .map(k => `<option value="${k}"${k === z.type ? ' selected' : ''}>${t('zoneType.' + k)}</option>`)
    .join('');
  const hasCnt = countable.includes(z.type);
  // шестерня: налаштування виду зони та її двері; у зони шухляд власних дверей немає
  const gear = zoneSettings[z.type]?.titleKey ?? (z.type === 'drawers' ? null : 'zone.doorSettings');
  return `<div class="zone" data-zone="${j}">
    <select class="select zone__type" data-field="zType">${opts}</select>
    <input class="input zone__count" data-field="zCount" type="number" min="1" max="20" value="${hasCnt ? z.count || 1 : ''}" ${hasCnt ? '' : 'disabled'} title="${t('zone.countTitle')}">
    <input class="input" data-field="zHeight" inputmode="numeric" placeholder="${t('common.auto')}" value="${isAuto(z.height) ? '' : z.height}" title="${t('zone.heightTitle')}">
    <div class="zone__btns">
      ${gear ? zoneSettingsBtn(gear) : ''}
      ${iconBtn('zUp', 'zone.up', '↑', j === 0)}
      ${iconBtn('zDown', 'zone.down', '↓', j === total - 1)}
      ${iconBtn('zDel', 'zone.delete', '✕', total === 1)}
    </div>
    <span class="calc zone__calc" data-calc="z-${i}-${j}">${calcMm(lz.h)}</span>
  </div>`;
}

// uid — префікс id екземпляра (для aria-controls); kinds — { zoneTypes, countable, zoneSettings } типу меблів
export function sectionCard(c, i, lc, { selected, collapsed, total, uid }, kinds) {
  const toggleKey = collapsed ? 'section.expand' : 'section.collapse';
  return `<div class="section${selected ? ' is-selected' : ''}${collapsed ? ' is-collapsed' : ''}" data-section="${i}">
    <div class="section__head">
      <button class="section__toggle" data-act="secToggle" aria-expanded="${!collapsed}" aria-controls="${uid}-section-${i}" title="${t(toggleKey)}">
        <span class="section__chevron" aria-hidden="true"></span>
        <b class="section__name">${t('section.name', { n: i + 1 })}</b>
        <span class="calc section__summary" data-calc="sum-${i}">${sectionSummary(lc)}</span>
      </button>
      ${iconBtn('secSettings', 'section.settingsTitle', GEAR_ICON.replace('option-btn__icon', 'btn__svg'))}
      ${iconBtn('secLeft', 'section.left', '←', i === 0)}
      ${iconBtn('secRight', 'section.right', '→', i === total - 1)}
      ${iconBtn('secDup', 'section.duplicate', COPY_ICON)}
      ${iconBtn('secDel', 'section.delete', '✕', total === 1)}
    </div>
    <div class="section__body" id="${uid}-section-${i}"${collapsed ? ' hidden' : ''}>
    <div class="section__row">${t('section.width')} <input class="input section__width" data-field="secWidth" inputmode="numeric" placeholder="${t('common.auto')}" value="${isAuto(c.width) ? '' : c.width}"> <span class="calc" data-calc="s-${i}">${calcMm(lc.w)}</span></div>
    <div class="zones">
      <div class="zone-head"><span>${t('section.zonesHead')}</span><span>${t('section.count')}</span><span>${t('section.height')}</span></div>
      ${c.zones.map((z, j) => zoneRow(z, i, j, lc.zones[j], c.zones.length, kinds)).join('')}
    </div>
    <button class="btn" data-act="zAdd">${t('section.addZone')}</button>
    </div>
  </div>`;
}
