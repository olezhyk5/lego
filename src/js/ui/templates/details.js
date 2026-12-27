import { t } from '../../i18n/index.js';
import { panelName, panelSize, edgeText } from '../../core/export.js';
import { viewSvg, num } from './drawing.js';

// Розмітка вікна «Деталі»: список деталей ДСП і аркуш деталі (заголовок, види, таблиця отворів).

export const detailsList = (drawings, selected) =>
  drawings
    .map(
      d => `<button type="button" class="details__item${d.number === selected ? ' is-selected' : ''}" data-part="${d.number}">
        <span class="details__num">${d.number}</span>
        <span>${panelName(d.panel)}<span class="details__size">${panelSize(d.panel)} · ${t('details.qty', { q: d.panel.q })}</span></span>
      </button>`,
    )
    .join('');

const where = side =>
  side === 'f1' || side === 'f2'
    ? t('details.face', { n: side === 'f1' ? 1 : 2 })
    : t('details.end', { name: side.toUpperCase() });

const holeRow = h => `<tr data-hole="${h.n}">
    <td>${h.n}</td><td>${h.use ? t(`hole.${h.use}`) : '—'}</td><td>${where(h.side)}</td><td>${num(h.x)}</td><td>${num(h.y)}</td>
    <td>${h.z === undefined ? '—' : num(h.z)}</td><td>${num(h.d)}</td>
    <td>${h.through ? t('details.through', { depth: num(h.depth) }) : num(h.depth)}</td>
  </tr>`;

const holeTable = holes =>
  holes.length
    ? `<div class="drawing__scroll"><table class="table drawing__table">
        <tr><th>№</th>${['use', 'where', 'x', 'y', 'z', 'diameter', 'depth'].map(k => `<th>${t(`details.${k}`)}</th>`).join('')}</tr>
        ${holes.map(holeRow).join('')}
      </table></div>`
    : `<p class="hint">${t('details.noHoles')}</p>`;

/** @param {import('../../core/drawings.js').PartDrawing} d */
export const partSheet = d => `<article class="drawing" data-sheet="${d.number}">
    <h3 class="drawing__title">№ ${d.number} · ${panelName(d.panel)}</h3>
    <p class="drawing__meta">${t('details.meta', { a: d.panel.a, b: d.panel.b, t: d.t, q: d.panel.q })}</p>
    <p class="drawing__meta">${t('details.edges', { edges: edgeText(d.panel) })}</p>
    <p class="hint">${t('details.hint')}</p>
    ${d.views.map((_, i) => viewSvg(d, i)).join('')}
    ${holeTable(d.holes)}
  </article>`;
