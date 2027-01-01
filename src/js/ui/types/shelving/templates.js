import { MAX_HEIGHT } from '../../../config/constants.js';
import { t } from '../../../i18n/index.js';
import { dimField } from '../../templates.js';

// HTML-шаблони форми стелажа. Картки секцій — спільні (ui/templates/sections.js).

export const DIMS = [
  { id: 'W', labelKey: 'sidebar.width', min: 300, max: 5000 },
  { id: 'H', labelKey: 'sidebar.height', min: 300, max: MAX_HEIGHT },
  { id: 'D', labelKey: 'sidebar.depth', min: 200, max: 900 },
];

// Над 3D на мобільному: габарити; цоколь і задня стінка — у налаштуваннях проєкту
export const setupMarkup = () => `<section class="card">
    <h2 class="card__title">${t('sidebar.dimensions')}</h2>
    <div class="dims">${DIMS.map(dimField).join('')}</div>
  </section>`;

// Під 3D на мобільному: секції
export const mainMarkup = () => `<section class="card">
    <h2 class="card__title">${t('sidebar.sections')}</h2>
    <div data-ref="sections"></div>
    <div class="section-actions">
      <button class="btn" data-ref="addSec">${t('sidebar.addSection')}</button>
      <button class="btn" data-ref="equalSec">${t('sidebar.equalSections')}</button>
    </div>
    <p class="hint">${t('sidebar.hint')}</p>
  </section>`;
