import { clone, isAuto } from '../utils/helpers.js';
import { shelvesFields } from './shelves-settings.js';
import { drawersFields } from './drawers-settings.js';
import { openZoneSettings } from './zone-settings.js';
import { openSectionSettings } from './section-settings.js';
import { calcMm } from './templates.js';
import { sectionCard, sectionSummary } from './templates/sections.js';

// Секції із зонами у формі типу (шафа, стелаж): дії з картками, поля зон, «Додати секцію».
// Розмітка — ui/templates/sections.js; хуки — data-ref="sections" і data-ref="addSec" / "equalSec" у шаблоні форми.

function onSectionAction(store, act, i, j) {
  const S = store.state.sections;
  const Z = S[i].zones;
  const ui = store.ui;
  switch (act) {
    case 'secToggle':
      if (ui.collapsed.has(S[i])) ui.collapsed.delete(S[i]);
      else ui.collapsed.add(S[i]);
      break;
    case 'secDup':
      // копія стає одразу праворуч від оригіналу й вибирається
      S.splice(i + 1, 0, clone(S[i]));
      ui.sel = i + 1;
      break;
    case 'secDel':
      // остання секція/зона не видаляється: кнопка вимкнена в шаблоні, тут — лише захист
      if (S.length > 1) {
        S.splice(i, 1);
        ui.sel = Math.max(0, Math.min(ui.sel, S.length - 1));
      }
      break;
    case 'secLeft':
      if (i > 0) {
        [S[i - 1], S[i]] = [S[i], S[i - 1]];
        ui.sel = i - 1;
      }
      break;
    case 'secRight':
      if (i < S.length - 1) {
        [S[i + 1], S[i]] = [S[i], S[i + 1]];
        ui.sel = i + 1;
      }
      break;
    case 'zAdd':
      Z.push({ type: 'shelves', count: 2, height: 'auto' });
      break;
    case 'zDel':
      if (Z.length > 1) Z.splice(j, 1);
      break;
    case 'zUp':
      if (j > 0) [Z[j - 1], Z[j]] = [Z[j], Z[j - 1]];
      break;
    case 'zDown':
      if (j < Z.length - 1) [Z[j + 1], Z[j]] = [Z[j], Z[j + 1]];
      break;
  }
}

// Індекси секції/зони для елемента всередині картки секції.
function position(el) {
  const secEl = el.closest('[data-section]');
  const zEl = el.closest('[data-zone]');
  return { secEl, i: secEl ? +secEl.dataset.section : -1, j: zEl ? +zEl.dataset.zone : -1 };
}

// Налаштування зон спільних видів у попапі (кнопка-шестерня в рядку зони, ui/zone-settings.js)
const SHARED_SETTINGS = {
  shelves: { titleKey: 'zone.shelvesSettings', fields: shelvesFields },
  drawers: { titleKey: 'zone.drawersSettings', fields: drawersFields },
};

/**
 * Підключає секції до форми. kinds — { zoneTypes, countable, zoneSettings? }: види зон типу, ті, що мають кількість,
 * і налаштування власних видів типу ({ вид: ZoneSettings }).
 * @param {import('./app.js').App} app
 * @param {{ zoneTypes: string[], countable: string[], zoneSettings?: object }} kinds
 */
export function initSections(app, kinds) {
  const { store, ref, update, uid } = app;
  const { countable } = kinds;
  const zoneSettings = { ...SHARED_SETTINGS, ...kinds.zoneSettings };
  const box = ref('sections');
  const calc = key => box.querySelector(`[data-calc="${key}"]`);
  // останній розрахунок: попапу секції треба знати, чи є в неї одинарні двері
  let layout;

  box.addEventListener('click', e => {
    const { secEl, i, j } = position(e.target);
    if (!secEl) return;
    const b = e.target.closest('[data-act]');
    const act = b?.dataset.act;
    const reselected = store.ui.sel !== i;
    if (reselected) {
      store.ui.sel = i;
      box
        .querySelectorAll('[data-section]')
        .forEach(el => el.classList.toggle('is-selected', +el.dataset.section === i));
      // перемикач невибраної розгорнутої секції лише вибирає її, а згорнуту — розгортає
      const onlySelect = act === 'secToggle' && !store.ui.collapsed.has(store.state.sections[i]);
      if (!b || onlySelect) return update(false);
    }
    if (!b) return;
    // попап не змінює проєкт: сайдбар не перемальовуємо, щоб фокус повернувся на кнопку
    if (act === 'secSettings') {
      if (reselected) update(false);
      return openSectionSettings(app, store.state.sections[i], layout.secs[i], i);
    }
    if (act === 'zSettings') {
      if (reselected) update(false);
      const { zones } = store.state.sections[i];
      return openZoneSettings(app, zones, j, zoneSettings[zones[j].type]);
    }
    onSectionAction(store, act, i, j);
    update(true);
    // сайдбар перемальовано — повертаємо фокус на перемикач, щоб не губився з клавіатури
    if (act === 'secToggle') box.querySelector(`[data-section="${i}"] [data-act="secToggle"]`).focus();
  });

  box.addEventListener('input', e => {
    const f = e.target.dataset.field;
    if (!f || f === 'zType') return;
    const { i, j } = position(e.target);
    const sec = store.state.sections[i];
    const v = e.target.value.trim();
    if (f === 'secWidth') sec.width = v === '' ? 'auto' : parseFloat(v) || 0;
    if (f === 'zHeight') sec.zones[j].height = v === '' ? 'auto' : parseFloat(v) || 0;
    if (f === 'zCount') sec.zones[j].count = Math.max(1, Math.min(20, parseInt(v) || 1));
    update(false);
    // update() зменшив ширину до межі типу (core/limits.js) — поле показує її, фокус лишається
    if (f === 'secWidth' && parseFloat(v) > sec.width) e.target.value = sec.width;
  });

  box.addEventListener('change', e => {
    if (e.target.dataset.field !== 'zType') return;
    const { i, j } = position(e.target);
    const z = store.state.sections[i].zones[j];
    z.type = e.target.value;
    if (countable.includes(z.type) && !z.count) z.count = z.type === 'drawers' ? 3 : 2;
    update(true);
  });

  ref('addSec').addEventListener('click', () => {
    store.state.sections.push({ width: 'auto', zones: [{ type: 'shelves', count: 3, height: 'auto' }] });
    store.ui.sel = store.state.sections.length - 1;
    update(true);
  });

  // Однакова ширина — це 'auto' в усіх секціях: залишок ділиться порівну й після зміни габаритів
  ref('equalSec').addEventListener('click', () => {
    store.state.sections.forEach(c => (c.width = 'auto'));
    update(true);
  });
  const syncEqual = () => (ref('equalSec').disabled = store.state.sections.every(c => isAuto(c.width)));

  return {
    render(L) {
      layout = L;
      const S = store.state.sections;
      if (store.ui.sel >= S.length) store.ui.sel = S.length - 1;
      box.innerHTML = S.map((c, i) =>
        sectionCard(
          c,
          i,
          L.secs[i],
          { selected: i === store.ui.sel, collapsed: store.ui.collapsed.has(c), total: S.length, uid },
          { ...kinds, zoneSettings },
        ),
      ).join('');
      syncEqual();
    },

    // Оновлює лише розраховані значення, не чіпаючи поля вводу (щоб не губився фокус).
    refresh(L) {
      layout = L;
      syncEqual();
      L.secs.forEach((c, i) => {
        const s = calc(`s-${i}`);
        if (s) s.textContent = calcMm(c.w);
        const sum = calc(`sum-${i}`);
        if (sum) sum.textContent = sectionSummary(c);
        c.zones.forEach((z, j) => {
          const e = calc(`z-${i}-${j}`);
          if (e) e.textContent = calcMm(z.h);
        });
      });
    },
  };
}
