import { t, tm, formatNumber } from '../i18n/index.js';
import { getType } from './registry.js';
import { sheetTotals, cutTotals } from './common/sheets.js';
import { sheetFitWarnings } from './common/production.js';
import { edgeRuns, edgeTotals, applyEdgeSettings } from './common/edges.js';
import { applyBackParts, applyBackGeometry } from './common/back.js';
import { fastenersLast } from './common/fasteners.js';
import { applyRunnerParts } from './common/runners.js';
import { applyFrontParts, applyFrontGeometry } from './common/drawer-fronts.js';
import { edgeMarks } from './common/edge-marks.js';
import { holeMarks } from './common/hole-marks.js';
import { applyJointParts, jointsOf } from './common/joint-parts.js';
import { settingsOf } from './settings.js';

export const panelSize = p => `${p.a} × ${p.b}`;
// Назва з кольором плити, якщо він є (color — core/common/back.js): «Задня стінка (ДВП), білий»
const withColor = (name, color) => (color ? t('report.colored', { name, color: t(`color.${color}`) }) : name);
export const panelName = p => withColor(t(p.key), p.color);
// Елемент фурнітури: колір — як у плити; model (core/common/runners.js) — після назви: «Напрямні (пара), Blum 560F»
export const itemName = i =>
  i.model ? t('report.modeled', { name: panelName(i), model: t(`runner.${i.model}`) }) : panelName(i);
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
export const cutLabel = r => t(`material.${r.mat}`);
export const cutLengthText = r => formatNumber(r.length, 2);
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
  // специфікація з урахуванням налаштувань проєкту: задня стінка (і задні торці без неї), стики на мініфіксах, колір фасадів
  // (за геометрією; до невидимих боковин — на конфірматах), потім кромка й модель направляючих; кріплення — разом у кінці елементів
  const parts = applyJointParts(applyBackParts(type.parts(s, L), settings.back), projectGeometry(s, L), settings.sides);
  const P = {
    ...parts,
    panels: applyEdgeSettings(applyFrontParts(parts, settings.drawers.front).panels, settings.edges),
    items: fastenersLast(applyRunnerParts(parts, settings.drawers.runner).items),
  };
  return {
    type,
    L,
    P,
    errs: L.errs,
    // попередження типу + загальні виробничі (деталь більша за лист)
    warns: [...L.warns, ...sheetFitWarnings(P.panels)],
    sheets: sheetTotals(P.panels),
    edges: edgeTotals(P.panels),
    cut: cutTotals(P.panels),
    summary: type.summary(s, L),
    describe: type.describe(s, L),
  };
}

/**
 * Геометрія для 3D і експорту з урахуванням налаштувань проєкту (задня стінка, колір фасадів шухляд) — пара до projectReport.
 * @param {import('./types.js').Project} s
 * @param {any} L розрахунок type.layout(s)
 */
export function projectGeometry(s, L) {
  const settings = settingsOf(s);
  const G = applyBackGeometry(getType(s.type).geometry(s, L), settings.back);
  return applyFrontGeometry(G, settings.drawers.front);
}

/**
 * Смужки підсвітки кромки в 3D для геометрії projectGeometry: видимі й невидимі торці з кромкою
 * за налаштуваннями проєкту (кромка, задня стінка).
 * @param {import('./types.js').Project} s
 * @param {any} L розрахунок type.layout(s)
 * @param {import('./types.js').Geometry} G геометрія projectGeometry(s, L)
 */
export function projectEdgeMarks(s, L, G) {
  const settings = settingsOf(s);
  const parts = applyBackParts(getType(s.type).parts(s, L), settings.back);
  return edgeMarks(G, parts.panels, settings.edges);
}

/**
 * Циліндри отворів присадки в 3D для геометрії projectGeometry (з урахуванням задньої стінки й стиків на мініфіксах).
 * @param {import('./types.js').Project} s
 * @param {any} L розрахунок type.layout(s)
 * @param {import('./types.js').Geometry} G геометрія projectGeometry(s, L)
 */
export function projectHoleMarks(s, L, G) {
  const settings = settingsOf(s);
  const { panels } = applyBackParts(getType(s.type).parts(s, L), settings.back);
  // panelFrames у holeMarks дає нові об'єкти рамок, тож отвори стиків шукаємо за боксом
  const { frames, holes } = jointsOf(G, panels, settings.sides);
  const byBox = new Map(frames.map(f => [f.box, holes.get(f) ?? []]));
  return holeMarks(G, panels, f => byBox.get(f.box) ?? []);
}

// Кількість отворів присадки в одній плиті (для звіту): 0 — без отворів
export const holeCount = p => p.holes?.length ?? 0;

// Клітинка присадки у звіті: кількість отворів і пази — «6 · паз 3,5 × 8, 13 мм від низу»; нічого — «—»
export function machiningText(p) {
  return holeCount(p) ? String(holeCount(p)) : '—';
}

export const fileBase = s => getType(s.type).fileBase(s);
