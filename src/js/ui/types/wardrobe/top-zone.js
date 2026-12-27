import { computeLayout } from '../../../core/types/wardrobe/layout.js';
import { enableTopZone, disableTopZone } from '../../../core/types/wardrobe/top-zone.js';

// Спільна верхня зона: чекбокс і поле висоти над секціями.

/** @param {import('../../app.js').App} app */
export function initTopZone({ store, ref, update }) {
  const input = ref('topZoneHeight');

  ref('topZone').addEventListener('change', e => {
    const s = store.state;
    if (e.target.checked) enableTopZone(s, computeLayout(s));
    else disableTopZone(s);
    update(true);
  });

  // порожнє чи некоректне поле проєкт не змінює; після виходу з поля повертається поточна висота
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    if (!(v >= 1)) return;
    store.state.topZone.height = v;
    update(false);
  });
  input.addEventListener('change', () => (input.value = store.state.topZone.height));

  ref('topZoneDoor').addEventListener('change', e => {
    if (e.target.checked) store.state.topZone.door = true;
    else delete store.state.topZone.door;
    update(false);
  });

  // двері, задані для всього виробу, перекривають двері верхньої зони
  const refresh = () => {
    const { topZone, doors = 'none' } = store.state;
    ref('topZoneDoorBox').hidden = !topZone || doors !== 'none';
    ref('topZoneDoor').checked = !!topZone?.door;
  };

  return {
    refresh,
    render() {
      refresh();
      const { topZone, sections } = store.state;
      // з однією секцією об'єднувати нічого; увімкнену зону не ховаємо, щоб її можна було вимкнути
      ref('topZoneBox').hidden = sections.length < 2 && !topZone;
      ref('topZone').checked = !!topZone;
      ref('topZoneField').hidden = !topZone;
      if (topZone) input.value = topZone.height;
    },
  };
}
