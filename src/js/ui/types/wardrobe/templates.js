import { TOP_MOUNTS, TOP_OVERHANG_SIDES, MAX_HEIGHT } from '../../../config/constants.js';
import { DOOR_TYPES } from '../../../core/types/wardrobe/constants.js';
import { t } from '../../../i18n/index.js';
import { round } from '../../../utils/helpers.js';
import { hingedStyleField } from '../../hinged-style.js';
import { dimField, hingeOptions, doorCountOptions } from '../../templates.js';

// HTML-шаблони форми шафи. Класи — для стилів, data-атрибути — для JS, тексти — лише через t().

export const DIMS = [
  { id: 'W', labelKey: 'sidebar.width', min: 300, max: 5000 },
  { id: 'H', labelKey: 'sidebar.height', min: 300, max: MAX_HEIGHT },
  { id: 'D', labelKey: 'sidebar.depth', min: 200, max: 900 },
];

// Над 3D на мобільному: габарити (цоколь — у налаштуваннях проєкту)
export const setupMarkup = () => `<section class="card">
    <h2 class="card__title">${t('sidebar.dimensions')}</h2>
    <div class="dims">${DIMS.map(dimField).join('')}</div>
  </section>`;

// Під 3D на мобільному: секції
export const mainMarkup = () => `<section class="card">
    <h2 class="card__title">${t('sidebar.sections')}</h2>
    <div class="top-zone" data-ref="topZoneBox">
      <label class="check">
        <input class="check__input" type="checkbox" data-ref="topZone">
        <span>${t('sidebar.topZone')}</span>
      </label>
      <label class="field" data-ref="topZoneField">
        <span>${t('sidebar.topZoneHeight')}</span>
        <input class="input" data-ref="topZoneHeight" type="number" inputmode="numeric" min="1" max="3000" step="any">
      </label>
      <label class="check" data-ref="topZoneDoorBox">
        <input class="check__input" type="checkbox" data-ref="topZoneDoor">
        <span>${t('sidebar.topZoneDoor')}</span>
      </label>
      <label class="field" data-ref="topZoneDoorCountBox" hidden>
        <span>${t('section.doorCount')}</span>
        <select class="select" data-ref="topZoneDoorCount">${doorCountOptions()}</select>
      </label>
      <label class="field" data-ref="topZoneHingeBox" hidden>
        <span>${t('section.hinge')}</span>
        <select class="select" data-ref="topZoneHinge">${hingeOptions()}</select>
      </label>
    </div>
    <div data-ref="sections"></div>
    <div class="section-actions">
      <button class="btn" data-ref="addSec">${t('sidebar.addSection')}</button>
      <button class="btn" data-ref="equalSec">${t('sidebar.equalSections')}</button>
    </div>
    <p class="hint">${t('sidebar.hint')}</p>
  </section>`;

// Вміст розділу «Кришка» в налаштуваннях. c — поточний корпус: carcass(s)
export function topSettingsForm(c) {
  const opts = TOP_MOUNTS.map(
    k => `<label class="choice__option">
      <input class="choice__input" type="radio" name="topMount" data-field="topMount" value="${k}"${k === c.mount ? ' checked' : ''}>
      <span>${t('topMount.' + k)}</span>
    </label>`,
  ).join('');
  return `<label class="check">
    <input class="check__input" type="checkbox" data-field="topDouble"${c.double ? ' checked' : ''}>
    <span>${t('topSettings.double')}</span>
  </label>
  <fieldset class="choice">
    <legend class="choice__legend">${t('topSettings.mount')}</legend>
    <div class="choice__options">${opts}</div>
  </fieldset>
  ${overhangFields(c)}`;
}

// Виступи кришки — лише для «Над боковинами»: блок ховається, поки обрано інше кріплення
function overhangFields(c) {
  const fields = TOP_OVERHANG_SIDES.map(
    k => `<label class="field">${t('topOverhang.' + k)}
      <input class="input" type="number" min="0" step="1" inputmode="numeric" data-field="topOverhang" data-side="${k}" value="${round(c.overhang[k])}">
    </label>`,
  ).join('');
  return `<fieldset class="choice" data-overhang${c.mount === 'over' ? '' : ' hidden'}>
    <legend class="choice__legend">${t('topSettings.overhang')}</legend>
    <div class="field-grid">${fields}</div>
  </fieldset>`;
}

// Схематичні іконки типів дверей: корпус спереду (48 × 48, колір — currentColor)
const DOOR_ICONS = {
  // відкритий корпус із полицями
  none: '<rect x="9" y="5" width="30" height="38" rx="1"/><path d="M9 18h30M9 30h30"/>',
  // дві стулки, що заходять одна за одну, на напрямній; стрілки — рух у сторони
  sliding:
    '<rect x="9" y="5" width="30" height="38" rx="1"/><rect x="12" y="8" width="14" height="32"/><rect x="22" y="10" width="14" height="30" stroke-dasharray="3 2"/><path d="M15 24h6m-6 0 2-2m-2 2 2 2M33 24h-4m4 0-2-2m2 2-2 2"/>',
  // ліва стулка прочинена на петлях, права закрита з ручкою
  hinged:
    '<rect x="9" y="5" width="30" height="38" rx="1"/><path d="M9 5 3 9v30l6 4"/><path d="M24 5v38"/><path d="M28 21v6"/>',
};

const doorIcon = k =>
  `<svg class="choice__icon" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DOOR_ICONS[k]}</svg>`;

// Вміст розділу «Двері» в налаштуваннях. doors — тип дверей проєкту (немає поля → none);
// hingedStyle — тип розпашних, список видно для розпашних і для дверей на окремих зонах (zoneDoors)
export function doorSettingsForm(doors = 'none', hingedStyle = undefined, zoneDoors = false) {
  const opts = DOOR_TYPES.map(
    k => `<label class="choice__option">
      <input class="choice__input" type="radio" name="doors" data-field="doors" value="${k}"${k === doors ? ' checked' : ''}>
      ${doorIcon(k)}
      <span>${t('doorType.' + k)}</span>
    </label>`,
  ).join('');
  return `<fieldset class="choice choice--icons">
    <legend class="choice__legend">${t('doorSettings.type')}</legend>
    <div class="choice__options">${opts}</div>
  </fieldset>
  <div data-hinged${doors === 'hinged' || (doors === 'none' && zoneDoors) ? '' : ' hidden'}>
    ${hingedStyleField(hingedStyle)}
  </div>
  <p class="hint">${t('doorSettings.zonesHint')}</p>`;
}
