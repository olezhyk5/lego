import { DEFAULT_HINGED_STYLE } from '../../../core/types/wardrobe/constants.js';
import { doorSettingsForm } from './templates.js';

// Розділ «Двері» попапу «Налаштування» (ui/settings.js): тип дверей (без / розсувні / розпашні),
// для розпашних — ще й їх тип (видимі / приховані боковини й кришка).
// Розсувні втоплюють наповнення (core/types/wardrobe).
/**
 * @param {import('../../app.js').App} app
 * @returns {import('../../templates/settings.js').SettingsSection}
 */
export function doorSection({ store }) {
  return {
    id: 'doors',
    titleKey: 'settings.doors',
    body: () => doorSettingsForm(store.state.doors, store.state.hingedStyle),
    onOpen: body => {
      body.addEventListener('change', e => {
        if (!e.target.matches('[data-field="doors"]')) return;
        body.querySelector('[data-hinged]').hidden = e.target.value !== 'hinged';
      });
    },
    save: body => {
      const doors = body.querySelector('[data-field="doors"]:checked').value;
      // незмінений вибір поля в проєкт не додає
      if (doors !== (store.state.doors ?? 'none')) store.state.doors = doors;
      // для інших типів дверей вибір розпашних не чіпаємо
      if (doors !== 'hinged') return;
      const style = body.querySelector('[data-field="hingedStyle"]').value;
      if (style === DEFAULT_HINGED_STYLE) delete store.state.hingedStyle;
      else store.state.hingedStyle = style;
    },
  };
}
