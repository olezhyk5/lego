import { projectDrawings } from '../core/drawings.js';
import { t } from '../i18n/index.js';
import { detailsList, partSheet } from './templates/details.js';
import { tooltipSvg } from './templates/drawing.js';
import { createPrinter } from './print.js';

// Вікно «Деталі» (кнопка в тулбарі): креслення деталей ДСП і їх друк (PDF — через діалог друку браузера).
// Друк: аркуші кладуться в окремий блок у body, а решту сторінки ховають стилі друку.

const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** @param {import('./app.js').App} app */
export function createDetails({ store, ref, root }) {
  const dialog = ref('details');
  const doc = root.ownerDocument;
  let drawings = [];
  let selected = 1;

  const current = () => drawings.find(d => d.number === selected);

  // Отвір n: підсвітити на кресленні й у таблиці та показати біля нього підказку; null — нічого
  function highlight(n) {
    const box = ref('detailsSheet');
    box
      .querySelectorAll('[data-hole]')
      .forEach(el => el.classList.toggle('is-highlighted', el.getAttribute('data-hole') === n));
    box.querySelector('.drawing__tip')?.remove();
    if (n !== null) showTip(box, n);
  }

  // Вузький екран: креслення ширше за нього — прокрутити до отвору, вибраного в таблиці
  function reveal(n) {
    const circle = ref('detailsSheet').querySelector(`circle[data-hole="${n}"]`);
    const scroller = circle?.closest('figure').lastElementChild;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
    circle.scrollIntoView({ block: 'center', inline: 'center' });
  }

  // Текст підказки — усі клітинки рядка отвору з підписами колонок таблиці
  function showTip(box, n) {
    const row = box.querySelector(`tr[data-hole="${n}"]`);
    const circle = box.querySelector(`circle[data-hole="${n}"]`);
    if (!row || !circle) return;
    const heads = [...row.closest('table').querySelectorAll('th')];
    const lines = [...row.cells]
      .map((cell, i) => [heads[i].textContent, cell.textContent])
      .filter(([, value]) => value !== '—')
      .map(([head, value]) => escape(`${head}: ${value}`));
    const svg = circle.ownerSVGElement;
    const [, , width, height] = svg.getAttribute('viewBox').split(' ').map(Number);
    const at = { x: Number(circle.getAttribute('cx')), y: Number(circle.getAttribute('cy')) };
    svg.insertAdjacentHTML('beforeend', tooltipSvg(lines, at, { width, height }));
  }

  function show() {
    ref('detailsList').innerHTML = detailsList(drawings, selected);
    ref('detailsSheet').innerHTML = current() ? partSheet(current()) : `<p class="hint">${t('details.empty')}</p>`;
    ref('detailsSheet').scrollTop = 0;
  }

  // Після зміни проєкту, поки вікно відкрите
  function refresh() {
    if (!dialog.open) return;
    drawings = projectDrawings(store.state);
    if (!current()) selected = 1;
    show();
  }

  const printer = createPrinter(doc);
  const print = list => list.length && printer.print(list.map(partSheet).join(''));

  ref('details-open').addEventListener('click', () => {
    dialog.showModal();
    refresh();
  });
  dialog.addEventListener('click', e => {
    if (e.target.closest('[data-details-close]')) return dialog.close();
    const part = e.target.closest('[data-part]');
    if (part) {
      selected = Number(part.dataset.part);
      show();
      ref('detailsList').querySelector('.is-selected').focus();
      return;
    }
    if (e.target.closest('[data-print]')) {
      return print(e.target.closest('[data-print]').dataset.print === 'all' ? drawings : [current()].filter(Boolean));
    }
    const n = e.target.closest('[data-hole]')?.getAttribute('data-hole') ?? null;
    highlight(n);
    if (e.target.closest('tr[data-hole]')) reveal(n);
  });
  dialog.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const hole = e.target.closest('[data-hole]');
    if (hole) highlight(hole.getAttribute('data-hole'));
  });

  return {
    refresh,
    destroy() {
      printer.destroy();
      if (dialog.open) dialog.close();
    },
  };
}
