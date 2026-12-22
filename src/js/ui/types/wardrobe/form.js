import { ZONE_TYPES, COUNTABLE_ZONES } from '../../../core/types/wardrobe/constants.js';
import { LEGS_MIN_H, LEGS_DEFAULT_H } from '../../../core/common/legs.js';
import { initSections } from '../../sections.js';
import { DIMS, setupMarkup, mainMarkup } from './templates.js';
import { topSection } from './top-settings.js';
import { doorSection } from './door-settings.js';
import { initTopZone } from './top-zone.js';
import { openRodSettings } from './rod-settings.js';

// Форма шафи: габарити, секції й зони; кришка й двері — розділи попапу «Налаштування». Контракт форми — див. ui/forms.js.

// Пресети без дверей: розділу «Двері» в налаштуваннях для них немає
const NO_DOOR_PRESETS = ['wardrobe.komod', 'wardrobe.tumba'];

const SECTION_KINDS = {
  zoneTypes: ZONE_TYPES,
  countable: COUNTABLE_ZONES,
  zoneSettings: {
    rod: { titleKey: 'zone.rodSettings', open: openRodSettings },
    pulloutRod: { titleKey: 'zone.rodSettings', open: openRodSettings },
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

  // Основа: без галочки поля base немає (= цоколь), щоб проєкт збігався з пресетами без нього.
  // Ніжки нижчі за мінімум не вмикаємо: піднімаємо основу до типової висоти.
  ref('baseLegs').addEventListener('change', e => {
    const s = store.state;
    if (e.target.checked) {
      s.base = 'legs';
      if (s.plinth < LEGS_MIN_H) ref('plinth').value = s.plinth = LEGS_DEFAULT_H;
    } else delete s.base;
    update(false);
  });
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
      ref('baseLegs').checked = store.state.base === 'legs';
    },

    render(L) {
      topZone.render();
      sections.render(L);
    },

    // Оновлює лише розраховані значення, не чіпаючи поля вводу (щоб не губився фокус).
    refresh: L => sections.refresh(L),

    settingsSections: () => [topSection(app), ...(NO_DOOR_PRESETS.includes(store.preset) ? [] : [doorSection(app)])],
  };
}
