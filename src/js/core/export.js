import { t, tm, formatNumber } from '../i18n/index.js';
import { getType } from './registry.js';
import { sheetTotals } from './common/sheets.js';
import { sheetFitWarnings } from './common/production.js';
import { edgeRuns, edgeTotals, applyEdgeSettings } from './common/edges.js';
import { settingsOf } from './settings.js';

export const panelSize = p => `${p.a} × ${p.b}`;
export const sheetLabel = r =>
  t('material.sheet', {
    name: t(`material.${r.mat}`),
    ...r.sheet,
    area: formatNumber((r.sheet.a * r.sheet.b) / 1e6, 2),
  });
export const areaText = r => formatNumber(r.area, 2);
// Кромка плити: «ПВХ 1 мм: 2 × 2400, 1 × 600» (n торців довжиною l, мм) по кожному типу кромки;
// named = false — без назви типу: «2 × 2400, 1 × 600»
export function edgeText(p, named = true) {
  const runs = edgeRuns(p);
  if (!runs.length) return t('edge.none');
  const types = [...new Set(runs.map(r => r.edge))];
  return types
    .map(edge => {
      const list = runs
        .filter(r => r.edge === edge)
        .map(r => t('edge.run', r))
        .join(', ');
      return named ? t('edge.cell', { name: t(`edge.${edge}`), runs: list }) : list;
    })
    .join('; ');
}
export const edgeLabel = r => t(`edge.${r.edge}`);
export const edgeLengthText = r => formatNumber(r.length, 2);
// Значення з summary(): повідомлення {key, params}, число або готовий рядок без тексту
export const valueText = v => (v && typeof v === 'object' ? tm(v) : v);
// Рядок опису: дочірні повідомлення (зони тощо) — через «→»
export const describeText = d => t(d.key, { ...d.params, children: (d.children || []).map(tm).join(' → ') });

/**
 * Усе, що показують звіт і експорт, для проєкту будь-якого типу (без тексту).
 * @param {import('./types.js').Project} s
 */
export function projectReport(s) {
  const type = getType(s.type);
  const L = type.layout(s);
  const parts = type.parts(s, L);
  // специфікація з урахуванням налаштувань проєкту (кромка)
  const P = { ...parts, panels: applyEdgeSettings(parts.panels, settingsOf(s).edges) };
  return {
    type,
    L,
    P,
    errs: L.errs,
    // попередження типу + загальні виробничі (деталь більша за лист)
    warns: [...L.warns, ...sheetFitWarnings(P.panels)],
    sheets: sheetTotals(P.panels),
    edges: edgeTotals(P.panels),
    summary: type.summary(s, L),
    describe: type.describe(s, L),
  };
}

// Рядки таблиці для CSV / буфера обміну (поточною мовою).
export function exportRows(s) {
  const R = projectReport(s);
  return [
    ...R.summary.map(r => [tm(r.label), valueText(r.value), '']),
    [],
    [t('report.part'), t('report.sizeMm'), t('report.qty'), t('report.edge')],
    ...R.P.panels.map(p => [t(p.key), panelSize(p), p.q, edgeText(p)]),
    [],
    [t('report.material'), t('report.area'), t('report.sheets')],
    ...R.sheets.map(r => [sheetLabel(r), areaText(r), r.sheets]),
    [],
    [t('report.edge'), t('report.edgeLength')],
    ...R.edges.map(r => [edgeLabel(r), edgeLengthText(r)]),
    [],
    [t('report.item'), t('report.size'), t('report.qty')],
    ...R.P.items.map(p => [t(p.key), tm(p.size), p.q]),
    [],
    [t(R.type.describeTitle.export)],
    ...R.describe.map(d => [describeText(d)]),
  ];
}

export const toCsv = rows =>
  '﻿' + rows.map(row => row.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';')).join('\r\n');

export const fileBase = s => getType(s.type).fileBase(s);
