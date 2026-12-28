import { ZONE_TYPES, COUNTABLE_ZONES } from '../../../core/types/wardrobe/constants.js';
import { initSections } from '../../sections.js';
import { plinthSection } from '../../plinth-settings.js';
import { DIMS, setupMarkup, mainMarkup } from './templates.js';
import { topSection } from './top-settings.js';
import { doorSection } from './door-settings.js';
import { initTopZone } from './top-zone.js';
import { rodFields } from './rod-settings.js';

// Форма шафи: габарити, секції й зони; цоколь, кришка й двері — розділи попапу «Налаштування». Контракт форми — див. ui/forms.js.

const SECTION_KINDS = {
  zoneTypes: ZONE_TYPES,
  countable: COUNTABLE_ZONES,
  zoneSettings: {
    rod: { titleKey: 'zone.rodSettings', fields: rodFields },
    pulloutRod: { titleKey: 'zone.rodSettings', fields: rodFields },
  },
};

function bind({ store, ref, update, fit }) {
  DIMS.forEach(({ id }) =>
    ref(id).addEventListener('input', e => {
      const v = parseFloat(e.target.value);
      store.state[id] = isNaN(v) ? 0 : v;
      update(false);
    }),
  );
  ['W', 'H', 'D'].forEach(k => ref(k).addEventListener('change', fit));
}

/** @type {import('../../forms.js').CreateForm} */
export function createWardrobeForm({ setup, main }, app) {
  const { store, ref } = app;
  setup.innerHTML = setupMarkup();
  main.innerHTML = mainMarkup();
  bind(app);
  const topZone = initTopZone(app);
  const sections = initSections(app, SECTION_KINDS);

  return {
    sync() {
      DIMS.forEach(({ id }) => (ref(id).value = store.state[id]));
    },

    render(L) {
      topZone.render(L);
      sections.render(L);
    },

    // Оновлює лише розраховані значення, не чіпаючи поля вводу (щоб не губився фокус).
    refresh(L) {
      topZone.refresh(L);
      sections.refresh(L);
    },

    settingsSections: () => [plinthSection(app), topSection(app), doorSection(app)],
  };
}
