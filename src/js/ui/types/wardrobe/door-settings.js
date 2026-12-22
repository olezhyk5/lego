import { doorSettingsForm } from './templates.js';

// Розділ «Двері» попапу «Налаштування» (ui/settings.js): тип дверей (без / розсувні / розпашні).
// Розсувні втоплюють наповнення (core/types/wardrobe).
/**
 * @param {import('../../app.js').App} app
 * @returns {import('../../templates/settings.js').SettingsSection}
 */
export function doorSection({ store }) {
  return {
    id: 'doors',
    titleKey: 'settings.doors',
    body: () => doorSettingsForm(store.state.doors),
    save: body => {
      const doors = body.querySelector('[data-field="doors"]:checked').value;
      // незмінений вибір поля в проєкт не додає
      if (doors !== (store.state.doors ?? 'none')) store.state.doors = doors;
    },
  };
}
