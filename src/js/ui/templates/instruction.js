import { t, tm } from '../../i18n/index.js';
import { itemName, panelName, panelSize, edgeText } from '../../core/export.js';
import { partNumbers } from '../../core/drawings.js';
import { MATERIALS } from '../../config/materials.js';

// Опис документа pdfmake для інструкції збирання: обкладинка, інструмент, комплектація, кроки.

const STYLES = {
  title: { fontSize: 18, bold: true, margin: [0, 0, 0, 10] },
  section: { fontSize: 14, bold: true, margin: [0, 12, 0, 6] },
  heading: { fontSize: 12, bold: true, margin: [0, 0, 0, 6] },
  label: { bold: true, margin: [0, 4, 0, 2] },
  head: { bold: true },
  warn: { bold: true, color: '#a4400f', margin: [0, 4, 0, 0] },
  hint: { color: '#666666', margin: [0, 0, 0, 8] },
};
// ширина тексту аркуша A4 з полями по 40 pt
const WIDTH = 515;

const text = (value, style) => ({ text: String(value), style });

const table = (heads, widths, rows) => ({
  table: {
    headerRows: 1,
    dontBreakRows: true,
    widths,
    body: [heads.map(k => text(t(k), 'head')), ...rows.map(cells => cells.map(c => String(c)))],
  },
  layout: 'lightHorizontalLines',
});

const image = (url, height) =>
  url ? [{ image: url, fit: [WIDTH, height], alignment: 'center', margin: [0, 0, 0, 6] }] : [];

const partsTable = (panels, numbers) =>
  table(
    ['assembly.number', 'report.part', 'report.sizeMm', 'assembly.thickness', 'report.qty', 'report.edge'],
    [22, '*', 70, 52, 28, 140],
    panels.map(p => [numbers.get(p) ?? '—', panelName(p), panelSize(p), p.t ?? MATERIALS[p.mat].t, p.q, edgeText(p)]),
  );

const itemsTable = items =>
  table(
    ['report.item', 'report.size', 'report.qty'],
    ['*', 210, 34],
    items.map(i => [itemName(i), tm(i.size), i.q]),
  );

function stepBlock(step, k, { P, numbers, url }) {
  const { module: m } = step;
  const module = m ? ` · ${t(m.count > 1 ? 'assembly.module' : 'assembly.oneModule', m)}` : '';
  const panels = step.panels.map(({ row, q }) => {
    const p = P.panels[row];
    const number = numbers.has(p) ? `№ ${numbers.get(p)} · ` : '';
    return `${number}${panelName(p)} ${panelSize(p)} — ${t('details.qty', { q })}`;
  });
  const items = step.items.map(({ row, q }) => `${itemName(P.items[row])} — ${t('details.qty', { q })}`);
  const listed = (label, list) => (list.length ? [text(t(label), 'label'), { ul: list }] : []);
  return {
    // крок не розривається між сторінками
    unbreakable: true,
    margin: [0, 0, 0, 14],
    stack: [
      text(`${k + 1}. ${tm(step.title)}${module}`, 'heading'),
      ...image(url, 210),
      ...listed('assembly.parts', panels),
      ...listed('assembly.hardware', items),
      { ol: step.notes.map(n => tm(n)), margin: [0, 4, 0, 0] },
    ],
  };
}

/**
 * @param {{ R: ReturnType<typeof import('../../core/export.js').projectReport>,
 *   A: ReturnType<typeof import('../../core/assembly/index.js').projectAssembly>, cover: string | null,
 *   images: (string | null)[] }} data
 */
export function instructionDocument({ R, A, cover, images }) {
  const { P } = R;
  const numbers = partNumbers(P.panels);
  const facts = [t('assembly.size', A.size), t('assembly.people', { n: A.people }), t('assembly.lift', { h: A.lift })];
  return {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 40],
    info: { title: t('assembly.title') },
    defaultStyle: { fontSize: 9 },
    styles: STYLES,
    content: [
      text(t('assembly.title'), 'title'),
      ...image(cover, 260),
      { ul: facts },
      ...A.warnings.map(w => text(tm(w), 'warn')),
      text(t('assembly.toolsTitle'), 'section'),
      { ul: A.tools.map(tool => tm(tool)) },
      text(t('assembly.partsTitle'), 'section'),
      partsTable(P.panels, numbers),
      text(t('assembly.hardwareTitle'), 'section'),
      P.items.length ? itemsTable(P.items) : { text: t('report.noItems') },
      { ...text(t('assembly.stepsTitle'), 'section'), pageBreak: 'before' },
      text(t('assembly.stepsHint'), 'hint'),
      ...A.steps.map((s, k) => stepBlock(s, k, { P, numbers, url: images[k] })),
    ],
  };
}
