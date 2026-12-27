import {
  itemName,
  panelSize,
  panelName,
  sheetLabel,
  areaText,
  describeText,
  edgeText,
  edgeLabel,
  edgeLengthText,
  cutLabel,
  cutLengthText,
  machiningText,
} from '../core/export.js';
import { partNumbers } from '../core/drawings.js';
import { t, tm } from '../i18n/index.js';

const row = cells => `<tr>${cells}</tr>`;
const head = (first, size, qty = 'report.qty') =>
  row(`<th>${t(first)}</th><th>${t(size)}</th><th class="table__qty">${t(qty)}</th>`);
const dataRow = (name, size, q) => row(`<td>${name}</td><td>${size}</td><td class="table__qty">${q}</td>`);
// Плита: + колонки кромки й отворів присадки (кількість на одну плиту) після кількості
const panelHead = () =>
  row(
    `<th>№</th><th>${t('report.part')}</th><th>${t('report.sizeMm')}</th>` +
      `<th class="table__qty">${t('report.qty')}</th><th>${t('report.edge')}</th>` +
      `<th class="table__qty">${t('report.holes')}</th>`,
  );
// named — з назвою типу кромки: потрібна, лише коли типів кілька (єдиний названо в підсумку кромки)
const panelRow = (p, named, number = '') =>
  row(
    `<td>${number}</td><td>${panelName(p)}</td><td>${panelSize(p)}</td><td class="table__qty">${p.q}</td><td>${edgeText(p, named)}</td>` +
      `<td class="table__qty">${machiningText(p)}</td>`,
  );

// Звіт під 3D: повідомлення, таблиці плит, листів, кромки й фурнітури, опис.
/** @param {import('./app.js').App} app */
export function createReport({ store, ref }) {
  // R — projectReport(s) з core/export.js
  function render(R) {
    const { P } = R;
    ref('msgs').innerHTML =
      R.errs.map(e => `<div class="message message--error" data-msg="error">⛔ ${tm(e)}</div>`).join('') +
      R.warns.map(w => `<div class="message message--warn" data-msg="warn">⚠ ${tm(w)}</div>`).join('');
    const numbers = partNumbers(P.panels);
    ref('tP').innerHTML = panelHead() + P.panels.map(p => panelRow(p, R.edges.length > 1, numbers.get(p))).join('');
    ref('tS').innerHTML =
      head('report.material', 'report.area', 'report.sheets') +
      R.sheets.map(r => dataRow(sheetLabel(r), areaText(r), r.sheets)).join('');
    ref('tE').innerHTML = R.edges.length
      ? row(`<th>${t('report.edge')}</th><th class="table__qty">${t('report.edgeLength')}</th>`) +
        R.edges.map(r => row(`<td>${edgeLabel(r)}</td><td class="table__qty">${edgeLengthText(r)}</td>`)).join('')
      : '';
    ref('tC').innerHTML = R.cut.length
      ? row(`<th>${t('report.cut')}</th><th class="table__qty">${t('report.cutLength')}</th>`) +
        R.cut.map(r => row(`<td>${cutLabel(r)}</td><td class="table__qty">${cutLengthText(r)}</td>`)).join('')
      : '';
    ref('tI').innerHTML = P.items.length
      ? head('report.item', 'report.size') + P.items.map(p => dataRow(itemName(p), tm(p.size), p.q)).join('')
      : row(`<td class="table__empty">${t('report.noItems')}</td>`);
    ref('descTitle').textContent = t(R.type.describeTitle.report);
    ref('desc').innerHTML = R.describe.map(d => `<li>${describeText(d)}</li>`).join('');
  }

  // Стан кнопки згортання (і після зміни мови — підказка перекладається)
  function syncToggle() {
    const collapsed = store.reportCollapsed;
    ref('reportCols').hidden = collapsed;
    ref('reportToggle').setAttribute('aria-expanded', String(!collapsed));
    ref('reportToggle').title = t(collapsed ? 'report.expand' : 'report.collapse');
  }

  // Згортання списків плит і елементів однією кнопкою; стан лише на час сесії.
  ref('reportToggle').addEventListener('click', () => {
    store.reportCollapsed = !store.reportCollapsed;
    syncToggle();
  });
  syncToggle();

  return { render, syncToggle };
}
