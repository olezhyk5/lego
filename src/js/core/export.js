import { t, tm, formatNumber } from '../i18n/index.js';
import { getType } from './registry.js';
import { sheetTotals } from './common/sheets.js';
import { sheetFitWarnings } from './common/production.js';
import { edgeRuns, edgeTotals, applyEdgeSettings } from './common/edges.js';
import { applyBackParts, applyBackGeometry } from './common/back.js';
import { settingsOf } from './settings.js';

export const panelSize = p => `${p.a} × ${p.b}`;
// Назва з кольором плити, якщо він є (color — core/common/back.js): «Задня стінка (ДВП), білий»
const withColor = (name, color) => (color ? t('report.colored', { name, color: t(`color.${color}`) }) : name);
export const panelName = p => withColor(t(p.key), p.color);
export const sheetLabel = r =>
  t('material.sheet', {
    name: withColor(t(`material.${r.mat}`), r.color),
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
// Рядок опису: дочірні повідомлення (зони тощо) — через «→»
export const describeText = d => t(d.key, { ...d.params, children: (d.children || []).map(tm).join(' → ') });

/**
 * Усе, що показують звіт і експорт, для проєкту будь-якого типу (без тексту).
 * @param {import('./types.js').Project} s
 */
export function projectReport(s) {
  const type = getType(s.type);
  const L = type.layout(s);
  const settings = settingsOf(s);
  // специфікація з урахуванням налаштувань проєкту: задня стінка (і задні торці без неї), потім кромка
  const parts = applyBackParts(type.parts(s, L), settings.back);
  const P = { ...parts, panels: applyEdgeSettings(parts.panels, settings.edges) };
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

/**
 * Геометрія для 3D і експорту з урахуванням налаштувань проєкту (задня стінка) — пара до projectReport.
 * @param {import('./types.js').Project} s
 * @param {any} L розрахунок type.layout(s)
 */
export const projectGeometry = (s, L) => applyBackGeometry(getType(s.type).geometry(s, L), settingsOf(s).back);

export const fileBase = s => getType(s.type).fileBase(s);
