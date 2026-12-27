import { t } from '../../../i18n/index.js';
import { hingedStyleField, saveHingedStyle } from '../../hinged-style.js';

// Розділ «Двері» стелажа: тип розпашних дверей. Самі двері вмикаються в налаштуваннях зони.

/**
 * @param {import('../../app.js').App} app
 * @returns {import('../../templates/settings.js').SettingsSection}
 */
export function doorSection({ store }) {
  return {
    id: 'doors',
    titleKey: 'settings.doors',
    body: () => `${hingedStyleField(store.state.hingedStyle)}
      <p class="hint">${t('doorSettings.zonesHint')}</p>`,
    save: body => saveHingedStyle(store.state, body),
  };
}
