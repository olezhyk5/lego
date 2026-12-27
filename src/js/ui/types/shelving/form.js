import { ZONE_TYPES, COUNTABLE_ZONES } from '../../../core/types/shelving/constants.js';
import { initSections } from '../../sections.js';
import { plinthSection } from '../../plinth-settings.js';
import { doorSection } from './door-settings.js';
import { DIMS, setupMarkup, mainMarkup } from './templates.js';

// Форма стелажа: габарити, секції й зони (цоколь і задня стінка — у налаштуваннях проєкту, ui/settings.js). Контракт форми — див. ui/forms.js.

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
export function createShelvingForm({ setup, main }, app) {
  const { store, ref } = app;
  setup.innerHTML = setupMarkup();
  main.innerHTML = mainMarkup();
  bind(app);
  const sections = initSections(app, { zoneTypes: ZONE_TYPES, countable: COUNTABLE_ZONES });

  return {
    sync() {
      DIMS.forEach(({ id }) => (ref(id).value = store.state[id]));
    },
    render: L => sections.render(L),
    refresh: L => sections.refresh(L),
    settingsSections: () => [plinthSection(app), doorSection(app)],
  };
}
