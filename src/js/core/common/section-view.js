import { round } from '../../utils/helpers.js';
import { msg } from './msg.js';

// Опис секцій для звіту, підписи зон і розмірні лінії в 3D

/** Рядок опису зони спільного виду {key, params} або null (інший вид — опише тип) */
export function zoneMsg(z) {
  const h = round(z.h);
  if (z.type === 'empty') return msg('describe.empty', { h });
  if (z.type === 'shelves') return msg('describe.shelves', { cnt: z.cnt, h });
  if (z.type === 'drawers') return msg('describe.drawers', { cnt: z.cnt, front: round(z.front), h });
  return null;
}

/**
 * Опис секцій: [{key, params, children}]; zoneText(z) — опис зони (за замовчуванням спільні види)
 */
export const describeSections = (L, zoneText = zoneMsg) =>
  L.secs.map(c => ({
    key: 'describe.section',
    params: { n: c.i + 1, w: round(c.w) },
    children: c.zones.map(zoneText).filter(Boolean),
  }));

/** Рядки підпису зони спільного виду в 3D або null */
export function zoneLabelLines(z) {
  if (z.type === 'empty') return [`${round(z.h)}`];
  if (z.type === 'shelves') return [msg('viewer.label.shelves', { cnt: z.cnt }), `${round(z.h)}`];
  if (z.type === 'drawers')
    return [msg('viewer.label.drawers', { cnt: z.cnt }), msg('viewer.label.drawersFront', { front: round(z.front) })];
  return null;
}

/**
 * Розмірні лінії, підписи зон і підсвітка вибраної секції (формат — Annotations у core/types.js).
 * labelLines(z) — рядки підпису зони (за замовчуванням спільні види).
 * @returns {{ dims: any[], labels: any[], highlight: any, lh: number }} lh — висота підпису, мм сцени
 */
export function sectionsAnnotations(s, L, { sel }, labelLines = zoneLabelLines) {
  const lh = Math.max(s.W, s.H, s.D) / 42; // висота підпису, мм сцени
  const o = lh * 2.2; // відступ розмірних ліній від корпусу
  const dims = [];
  const dim = (from, to, text, tick, k) => dims.push({ from, to, text, tick, size: lh * k });
  const UP = [0, 1, 0],
    SIDE = [1, 0, 0];

  dim([0, s.H + o * 2.1, s.D], [s.W, s.H + o * 2.1, s.D], `${s.W}`, UP, 1);
  // ширини двох корпусів
  if (L.seam) {
    const y = s.H + o * 1.55;
    dim([0, y, s.D], [L.seam.x, y, s.D], `${round(L.seam.x)}`, UP, 0.85);
    dim([L.seam.x, y, s.D], [s.W, y, s.D], `${round(s.W - L.seam.x)}`, UP, 0.85);
  }
  if (L.secs.length > 1)
    L.secs.forEach(c => dim([c.x, s.H + o, s.D], [c.x + c.w, s.H + o, s.D], `${round(c.w)}`, UP, 0.85));
  dim([-o, 0, s.D], [-o, s.H, s.D], `${s.H}`, SIDE, 1);
  dim([s.W + o, 0, 0], [s.W + o, 0, s.D], `${s.D}`, SIDE, 1);
  if (s.plinth > 0) dim([s.W + o, 0, s.D], [s.W + o, s.plinth, s.D], `${s.plinth}`, SIDE, 0.75);

  const labels = L.secs.flatMap(c =>
    c.zones.map(z => ({
      lines: labelLines(z) ?? [`${round(z.h)}`],
      pos: [c.x + c.w / 2, (z.top + z.bottom) / 2, s.D + 25],
      size: lh * 0.8,
      style: 'zone',
    })),
  );

  const selSec = L.secs[sel];
  const highlight =
    selSec && L.secs.length > 1 ? { x: selSec.x, y: L.y0, z: 0, w: selSec.w, h: L.secH, d: s.D + 2 } : null;

  return { dims, labels, highlight, lh };
}
