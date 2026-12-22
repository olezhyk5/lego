import { TOP_OVERHANG_SIDES } from '../../../config/constants.js';
import { carcass } from '../../../core/common/carcass.js';
import { topSettingsForm } from './templates.js';

// Розділ «Кришка» попапу «Налаштування» (ui/settings.js).
// Пошук у тілі попапу
const $ = (sel, body) => body.querySelector(sel);
const $$ = (sel, body) => Array.from(body.querySelectorAll(sel));

// Кришка з полів попапу; виступи — лише для «Над боковинами», порожнє / від'ємне поле → 0
function readTop(body) {
  const mount = $('[data-field="topMount"]:checked', body).value;
  const top = { mount, double: $('[data-field="topDouble"]', body).checked };
  if (mount === 'over') {
    top.overhang = Object.fromEntries(
      $$('[data-field="topOverhang"]', body).map(el => [el.dataset.side, Math.max(0, Math.round(+el.value || 0))]),
    );
  }
  return top;
}

// Чи відрізняється вибір від поточної кришки
const changed = (top, c) =>
  top.mount !== c.mount ||
  top.double !== c.double ||
  (top.mount === 'over' && TOP_OVERHANG_SIDES.some(k => top.overhang[k] !== Math.round(c.overhang[k])));

/**
 * @param {import('../../app.js').App} app
 * @returns {import('../../templates/settings.js').SettingsSection}
 */
export function topSection({ store }) {
  return {
    id: 'top',
    titleKey: 'settings.top',
    body: () => topSettingsForm(carcass(store.state)),
    onOpen: body => {
      // виступи — лише для «Над боковинами»
      body.addEventListener('change', e => {
        if (e.target.matches('[data-field="topMount"]')) $('[data-overhang]', body).hidden = e.target.value !== 'over';
      });
    },
    save: body => {
      const top = readTop(body);
      // незмінена кришка поля в проєкт не додає
      if (changed(top, carcass(store.state))) store.state.top = top;
    },
  };
}
