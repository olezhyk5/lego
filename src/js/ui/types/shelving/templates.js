import { t } from '../../../i18n/index.js';
import { dimField } from '../../templates.js';

// HTML-шаблони форми стелажа. Картки секцій — спільні (ui/templates/sections.js).

export const DIMS = [
  { id: 'W', labelKey: 'sidebar.width', min: 300, max: 5000 },
  { id: 'H', labelKey: 'sidebar.height', min: 300, max: 3000 },
  { id: 'D', labelKey: 'sidebar.depth', min: 200, max: 900 },
  { id: 'plinth', labelKey: 'sidebar.plinth', min: 0, max: 200 },
];

// Над 3D на мобільному: габарити, основа (цоколь / регульовані опори) і задня стінка
export const setupMarkup = () => `<section class="card">
    <h2 class="card__title">${t('sidebar.dimensions')}</h2>
    <div class="dims">${DIMS.map(dimField).join('')}</div>
    <label class="check">
      <input class="check__input" type="checkbox" data-ref="baseLegs">
      <span>${t('sidebar.baseLegs')}</span>
    </label>
    <label class="check">
      <input class="check__input" type="checkbox" data-ref="back">
      <span>${t('sidebar.back')}</span>
    </label>
  </section>`;

// Під 3D на мобільному: секції
export const mainMarkup = () => `<section class="card">
    <h2 class="card__title">${t('sidebar.sections')}</h2>
    <div data-ref="sections"></div>
    <button class="btn" data-ref="addSec">${t('sidebar.addSection')}</button>
    <p class="hint">${t('sidebar.hint')}</p>
  </section>`;
