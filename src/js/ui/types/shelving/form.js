import { ZONE_TYPES, COUNTABLE_ZONES } from '../../../core/types/shelving/constants.js';
import { LEGS_MIN_H, LEGS_DEFAULT_H } from '../../../core/common/legs.js';
import { initSections } from '../../sections.js';
import { DIMS, setupMarkup, mainMarkup } from './templates.js';

// Форма стелажа: габарити, основа, задня стінка, секції й зони. Контракт форми — див. ui/forms.js.

function bind({ store, ref, update, fit }) {
  DIMS.forEach(({ id }) =>
    ref(id).addEventListener('input', e => {
      const v = parseFloat(e.target.value);
      store.state[id] = isNaN(v) ? 0 : v;
      update(false);
    }),
  );
  ['W', 'H', 'D'].forEach(k => ref(k).addEventListener('change', fit));

  // Основа: без галочки поля base немає (= цоколь). Ніжки нижчі за мінімум не вмикаємо: піднімаємо основу.
  ref('baseLegs').addEventListener('change', e => {
    const s = store.state;
    if (e.target.checked) {
      s.base = 'legs';
      if (s.plinth < LEGS_MIN_H) ref('plinth').value = s.plinth = LEGS_DEFAULT_H;
    } else delete s.base;
    update(false);
  });

  // Задня стінка: є — поля немає (як у пресетах), без неї — back: false
  ref('back').addEventListener('change', e => {
    if (e.target.checked) delete store.state.back;
    else store.state.back = false;
    update(false);
  });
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
      ref('baseLegs').checked = store.state.base === 'legs';
      ref('back').checked = store.state.back !== false;
    },
    render: L => sections.render(L),
    refresh: L => sections.refresh(L),
  };
}
