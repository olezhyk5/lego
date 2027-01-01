import { T, GAP, SHELF_SETBACK } from '../../config/constants.js';
import { isAuto, round } from '../../utils/helpers.js';
import { msg } from './msg.js';
import {
  drawerWarnings,
  drawerDepth,
  drawerBox,
  drawerFrontHoles,
  addDrawerParts,
  addDrawerGeometry,
} from './drawers.js';
import { runnerOf } from './runners.js';
import { thickness } from './geometry-builder.js';
import { JOIN_SIDE, seamCount, seamLegRows } from './split.js';
import { LEG, legInset, legRows } from './legs.js';
import { DRAWER_ZONE_BACK } from './back.js';
import {
  isRemovable,
  removableCount,
  normalizeMounts,
  addRemovableShelfParts,
  addRemovableShelfGeometry,
} from './removable-shelves.js';
import { ZONE_DOORS, HINGE_SIDES, DOOR_COUNTS } from './doors.js';
import { addHandleParts, addHandleBores, HANDLE_LEN } from './opening.js';
import { isBehindDoor, innerRecess } from './overlay-fronts.js';
import { drawerHandleOf, DRAWER_HANDLES, DRAWER_HANDLE_D, GRIP_GAP } from './drawer-handles.js';

// Секції зліва направо із зонами зверху вниз (шафа, стелаж). Спільні види зон — порожня, полиці, шухляди;
// інші види (штанга тощо) тип додає сам через параметри-обробники. Поля проєкту: W, sections.

// Види зон, які знає цей блок; у яких є поле «кількість»
export const SECTION_ZONES = ['empty', 'shelves', 'drawers'];
export const SECTION_COUNTABLE = ['shelves', 'drawers'];

// Розміри, потрібні лише для моделі (у специфікації їх немає), мм
const HANDLE_H = 12;

// Висота фасаду шухляди в зоні h: edges — зазори зверху й знизу зони разом, між фасадами — GAP
export function drawerFront(h, cnt, edges = 2 * GAP, between = GAP) {
  return (h - edges - (cnt - 1) * between) / cnt;
}

// Без ручок: від низу корпусу шухляди до верху фасаду (найменше з зони, щоб корпуси були однакові)
const gripLip = z => (z.handle === 'none' ? Math.min(...z.fronts.map(f => f.y + f.h - f.boxY)) : undefined);

// Чи стоїть плита під зоною j: між двома зонами шухляд її немає — фасади йдуть суцільним рядом
export function hasShelfBelow(zones, j) {
  return j < zones.length - 1 && !(zones[j].type === 'drawers' && zones[j + 1].type === 'drawers');
}

/**
 * Ширини секцій і висоти зон + помилки/попередження (у errs / warns).
 * y0 — низ простору секцій (верх дна), secTop — верх (низ кришки або полиці над секціями),
 * inD — глибина наповнення, drawerD — передня площина накладних фасадів шухляд, insetD — вкладних (між
 * боковинами); зона шухляд отримує свою (z.drawerD), за overlayAll усі накладні. zoneWarnings({ z, name, h, w, inD }) — перевірки видів зон типу (напр. штанга).
 * @param {{ W: number, sections: any[], doors?: string }} s
 * @param {{ y0: number, secTop: number, inD: number, drawerD?: number, insetD?: number, overlayAll?: boolean,
 *   zoneWarnings?: (zone: any) => any[], split?: boolean }} opts split — два корпуси (core/common/split.js):
 *   на межі секцій дві стикові боковини; повертається seam — { k: секцій ліворуч, x: площина стику }
 * @param {any[]} errs
 * @param {any[]} warns
 */
export function layoutSections(s, opts, errs, warns) {
  const { y0, secTop, inD, drawerD = inD, insetD = drawerD, overlayAll = false, zoneWarnings = () => [] } = opts;
  const { split = false } = opts;
  const n = s.sections.length;
  const innerW = s.W - 2 * T - Math.max(0, n - 1) * T - (split ? T : 0);
  let fW = 0,
    aW = 0;
  s.sections.forEach(c => (isAuto(c.width) ? aW++ : (fW += +c.width || 0)));
  const autoW = aW ? (innerW - fW) / aW : 0;
  if (aW && autoW < 100) errs.push(msg('check.widthsOverflow', { auto: round(autoW) }));
  if (!aW && Math.abs(fW - innerW) > 1)
    errs.push(msg('check.widthsMismatch', { sum: round(fW), avail: round(innerW) }));

  const secH = secTop - y0;
  const k = split
    ? seamCount(
        s.W,
        s.sections.map(c => (isAuto(c.width) ? autoW : +c.width || 0)),
      )
    : null;
  /** @type {{ k: number, x: number } | null} */
  let seam = null;
  let x = T;
  const secs = s.sections.map((c, i) => {
    const name = msg('section.name', { n: i + 1 });
    const w = isAuto(c.width) ? autoW : +c.width || 0;
    let fH = 0,
      aH = 0;
    c.zones.forEach(z => (isAuto(z.height) ? aH++ : (fH += +z.height || 0)));
    const shelves = c.zones.filter((_, j) => hasShelfBelow(c.zones, j)).length;
    const avail = secH - shelves * T;
    const autoH = aH ? (avail - fH) / aH : 0;
    if (aH && autoH < 60) errs.push(msg('check.heightsOverflow', { name, auto: round(autoH) }));
    if (!aH && c.zones.length && Math.abs(fH - avail) > 1)
      errs.push(msg('check.heightsMismatch', { name, sum: round(fH), avail: round(avail) }));
    if (w > 0 && w < 250) warns.push(msg('check.narrowSection', { name, w: round(w) }));
    if (w > 1000) warns.push(msg('check.wideSection', { name, w: round(w) }));

    let y = secTop;
    const zones = c.zones.map((z, j) => {
      const h = isAuto(z.height) ? autoH : +z.height || 0;
      const top = y,
        bottom = y - h;
      const shelfBelow = hasShelfBelow(c.zones, j);
      y = bottom - (shelfBelow ? T : 0);
      const zn = msg('zone.name', { n: i + 1, z: j + 1 });
      const cnt = Math.max(1, +z.count || 1);
      // на стику із сусідньою зоною шухляд — половина зазору з кожного боку, разом GAP
      // без ручок над кожним фасадом — GRIP_GAP, тож зона над такою своїм нижнім зазором його не збільшує
      const grip = z.type === 'drawers' && drawerHandleOf(s, z) === 'none';
      const next = c.zones[j + 1];
      const gripNext = !shelfBelow && next?.type === 'drawers' && drawerHandleOf(s, next) === 'none';
      const gapTop = grip ? GRIP_GAP : j > 0 && !hasShelfBelow(c.zones, j - 1) ? GAP / 2 : GAP;
      const gapBottom = gripNext ? 0 : j < c.zones.length - 1 && !shelfBelow ? GAP / 2 : GAP;
      const between = grip ? GRIP_GAP : GAP;
      const front = z.type === 'drawers' ? drawerFront(h, cnt, gapTop + gapBottom, between) : 0;
      // за дверима: фасад утоплений від наповнення під ручку; ширину й попередження дає fitInnerDrawers
      const behind = !overlayAll && s.doors !== 'sliding' && isBehindDoor(z);
      const zoneD = behind ? inD - innerRecess(drawerHandleOf(s, z)) : overlayAll || z.overlay ? drawerD : insetD;
      warns.push(...zoneWarnings({ z, name: zn, h, w, inD }));
      if (z.type === 'drawers') {
        if (front < 100) warns.push(msg('check.drawerSmall', { name: zn, h: round(front) }));
        if (front > 350) warns.push(msg('check.drawerLarge', { name: zn, h: round(front) }));
        if (top > 1300) warns.push(msg('check.drawersHigh', { name: zn, top: round(top) }));
        if (!behind)
          warns.push(
            ...drawerWarnings({ name: zn, frontW: w - 2 * GAP, depth: drawerDepth(zoneD), runner: runnerOf(s) }),
          );
      }
      if (z.type === 'shelves') {
        const gap = (h - cnt * T) / (cnt + 1);
        if (gap < 150) warns.push(msg('check.shelvesTight', { name: zn, gap: round(gap) }));
      }
      const runner = z.type === 'drawers' ? { runner: runnerOf(s), drawerD: zoneD, handle: drawerHandleOf(s, z) } : {};
      // фасади шухляд між боковинами / перегородками; накладні замість них ставить core/common/doors.js.
      // boxY, boxH — за ними стоїть корпус шухляди
      const fronts =
        z.type === 'drawers'
          ? {
              fronts: Array.from({ length: cnt }, (_, k) => {
                const fy = bottom + gapBottom + (front + between) * k;
                return { x: x + GAP, y: fy, w: w - 2 * GAP, h: front, boxY: fy, boxH: front };
              }),
            }
          : {};
      return Object.assign({}, z, { h, top, bottom, cnt, shelfBelow, front, gapBottom }, runner, fronts);
    });
    const out = { i, x, w, zones, hinge: c.hinge, doorCount: c.doorCount };
    x += w + T;
    if (i + 1 === k) {
      // стикова боковина цієї секції, площина стику й боковина наступної
      seam = { k, x };
      Object.assign(out, { seamRight: true });
      x += T;
    }
    if (i === k) Object.assign(out, { seamLeft: true });
    return out;
  });
  return { secs, innerW, secH, seam: /** @type {{ k: number, x: number } | null} */ (seam) };
}

/**
 * Ряди ніжок під секціями (ліві краї): обов'язкові — на LEG_END_INSET від боковин (вузький корпус — ближче),
 * по осях перегородок і по боках стику корпусів, між ними — проміжні (legRows)
 */
export function sectionLegRows(W, secs, /** @type {{ x: number } | null} */ seam = null) {
  const inner = secs
    .slice(0, -1)
    .flatMap(c => (c.seamRight && seam ? seamLegRows(seam.x) : [c.x + c.w + T / 2 - LEG / 2]));
  const inset = legInset(W - 2 * T);
  return legRows([T + inset, ...inner, W - T - LEG - inset]);
}

/**
 * Плити й фурнітура однієї зони спільних видів (і полиця під зоною).
 * @param {import('./parts-builder.js').PartsBuilder} P
 */
export function addZoneParts(P, c, z, inD) {
  if (z.shelfBelow) P.panel('part.zoneShelf', c.w, inD - SHELF_SETBACK, 1);
  if (z.type === 'shelves') {
    const removable = removableCount(z.cnt, z.mounts);
    P.panel('part.shelf', c.w, inD - SHELF_SETBACK, z.cnt - removable);
    addRemovableShelfParts(P, c.w, inD - SHELF_SETBACK, removable);
  }
  if (z.type === 'drawers') {
    const o = z.opening ?? c; // за дверима проріз вужчий за секцію
    const box = drawerBox(o.w, z.fronts[0].boxH, z.drawerD, z.runner, gripLip(z));
    z.fronts.forEach(f => {
      // корпус шухляди не завжди посередині накладного фасаду
      const shift = { x: o.x + o.w / 2 - (f.x + f.w / 2), y: f.boxY - f.y };
      P.drilledPanel('part.drawerFront', f.w, f.h, 1, drawerFrontHoles(f.w, box, shift));
    });
    addDrawerParts(P, box, z.cnt, { push: z.handle === 'push' });
    if (z.handle === 'handle') addHandleParts(P, z.cnt, { drawer: true });
  }
}

/**
 * Геометрія однієї зони спільних видів (і полиця під зоною); наповнення — від z = 0 до D, фасади шухляд — до z.drawerD.
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 */
export function addZoneGeometry(G, c, z, D) {
  if (z.shelfBelow) G.panel('part.zoneShelf', 'shelf', c.x, z.bottom - T, 0, c.w, T, D - SHELF_SETBACK);
  if (z.type === 'shelves') {
    const gap = (z.h - z.cnt * T) / (z.cnt + 1);
    for (let k = 0; k < z.cnt; k++) {
      const y = z.bottom + gap * (k + 1) + T * k;
      if (isRemovable(k, z.mounts)) addRemovableShelfGeometry(G, { x: c.x, y, w: c.w, depth: D - SHELF_SETBACK });
      else G.panel('part.shelf', 'shelf', c.x, y, 0, c.w, T, D - SHELF_SETBACK);
    }
  }
  if (z.type === 'drawers') {
    const frontT = thickness(); // фасад з ДСП, як у специфікації
    const o = z.opening ?? c;
    const hw = Math.min(HANDLE_LEN, o.w - 20);
    z.fronts.forEach(f => {
      const box = drawerBox(o.w, f.boxH, z.drawerD, z.runner, gripLip(z));
      const frontZ = z.drawerD - frontT;
      addDrawerGeometry(G, box, o.x, f.boxY, frontZ, () => {
        G.panel('part.drawerFront', 'front', f.x, f.y, frontZ, f.w, f.h, frontT);
        if (z.handle !== 'handle') return;
        const hx = f.x + f.w / 2 - hw / 2;
        const hy = f.y + f.h * 0.62;
        G.hardware('part.handle', 'handle', hx, hy, z.drawerD, hw, HANDLE_H, DRAWER_HANDLE_D);
        // гвинти — крізь фасад і передню стінку корпусу шухляди
        const cx = f.x + f.w / 2;
        addHandleBores(G, cx, hy + HANDLE_H / 2, frontZ);
        addHandleBores(G, cx, hy + HANDLE_H / 2, frontZ - T);
      });
    });
  }
}

/**
 * Ряди зон шухляд секції: зони шухляд підряд без полиці між ними — один ряд. [{ top, bottom }], мм:
 * верх (низ полиці чи кришки над рядом) і низ (верх полиці чи дна під ним); opening — звужений проріз за дверима.
 */
export function drawerRuns(c) {
  const runs = [];
  c.zones.forEach((z, j) => {
    if (z.type !== 'drawers') return;
    const prev = c.zones[j - 1];
    if (prev?.type === 'drawers' && !prev.shelfBelow) runs[runs.length - 1].bottom = z.bottom;
    else runs.push({ top: z.top, bottom: z.bottom, ...(z.opening ? { opening: z.opening } : {}) });
  });
  return runs;
}

/**
 * Плити ДСП, що закривають ряди шухляд ззаду: між боковинами / перегородками, на висоту ряду.
 * Тип будує їх завжди; лишаються вони лише без задньої стінки (applyBackParts у core/common/back.js).
 * @param {import('./parts-builder.js').PartsBuilder} P
 */
export function addDrawerBackParts(P, L) {
  L.secs.forEach(c => drawerRuns(c).forEach(r => P.panel(DRAWER_ZONE_BACK, r.top - r.bottom, (r.opening ?? c).w, 1)));
}

/**
 * Плити за рядами шухляд у моделі: задня площина врівень із задньою площиною корпусу (z = 0)
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 */
export function addDrawerBackGeometry(G, L) {
  L.secs.forEach(c =>
    drawerRuns(c).forEach(r => {
      const o = r.opening ?? c;
      G.panel(DRAWER_ZONE_BACK, 'wood', o.x, r.bottom, 0, o.w, r.top - r.bottom, T);
    }),
  );
}

/** Перегородки між секціями й стикові боковини (специфікація); Hin — висота боковин від дна до кришки */
export function addDividerParts(P, L, inD) {
  P.panel('part.divider', L.secH, inD, L.secs.length - 1 - (L.seam ? 1 : 0));
  if (L.seam) P.panel(JOIN_SIDE, L.Hin, inD, 2);
}

/**
 * Перегородки між секціями (геометрія). На стику корпусів — дві боковини від дна до кришки (повз полицю
 * спільної верхньої зони): кришка лежить на них.
 */
export function addDividersGeometry(G, L, D) {
  L.secs.forEach((c, idx) => {
    if (idx === L.secs.length - 1) return;
    if (c.seamRight) [0, T].forEach(dx => G.panel(JOIN_SIDE, 'wood', c.x + c.w + dx, L.y0, 0, T, L.Hin, D));
    else G.panel('part.divider', 'wood', c.x + c.w, L.y0, 0, T, L.secH, D);
  });
}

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

// Межі формату навмисно широкі: це перевірка формату, а не конструкції (її робить check.* у layout)
const MAX_MM = 10000;
const MAX_ITEMS = 30; // секцій, зон у секції
const MAX_COUNT = 20; // полиць / шухляд у зоні

const field = (name, params) => ({ key: `validate.field.${name}`, params });

/** @param {import('../validate.js').Checker} check */
function normalizeZone(z, i, j, check, { zoneTypes, countable, extraFields }) {
  const path = ['sections', i, 'zones', j];
  const p = { n: i + 1, z: j + 1 };
  if (!check.object(z, path, field('zone', p))) return null;
  const out = {};
  if (check.oneOf(z.type, zoneTypes, [...path, 'type'], field('zoneType', p))) out.type = z.type;
  if (check.autoOrNumber(z.height, [...path, 'height'], field('zoneHeight', p), 1, MAX_MM)) out.height = z.height;
  if (countable.includes(z.type)) {
    if (check.integer(z.count, [...path, 'count'], field('zoneCount', p), 1, MAX_COUNT)) out.count = z.count;
  } else if (Number.isInteger(z.count) && z.count >= 1 && z.count <= MAX_COUNT) {
    // у зоні без кількості поле не перевіряємо: UI зберігає його, щоб не губити при зміні типу
    out.count = z.count;
  }
  // кріплення полиць, як і кількість, лишається при зміні виду зони
  const mounts = normalizeMounts(z.mounts, [...path, 'mounts'], check, field('zoneMounts', p), MAX_COUNT);
  if (mounts) out.mounts = mounts;
  // накладний фасад зони шухляд так само не губиться при зміні виду
  if (z.overlay !== undefined && check.boolean(z.overlay, [...path, 'overlay'], field('zoneOverlay', p)))
    out.overlay = z.overlay;
  // ручки шухляд зони замість налаштувань проєкту; теж не губляться при зміні виду
  if (z.handle !== undefined && check.oneOf(z.handle, DRAWER_HANDLES, [...path, 'handle'], field('zoneHandle', p)))
    out.handle = z.handle;
  // двері зони, як і кріплення, лишаються при зміні її виду
  if (z.door !== undefined && check.oneOf(z.door, ZONE_DOORS, [...path, 'door'], field('zoneDoor', p)))
    out.door = z.door;
  extraFields?.(z, out, path, p, check);
  return out;
}

/** @param {import('../validate.js').Checker} check */
function normalizeSection(c, i, check, kinds) {
  const path = ['sections', i];
  const p = { n: i + 1 };
  if (!check.object(c, path, field('section', p))) return null;
  const out = {};
  if (check.autoOrNumber(c.width, [...path, 'width'], field('sectionWidth', p), 1, MAX_MM)) out.width = c.width;
  if (c.hinge !== undefined && check.oneOf(c.hinge, HINGE_SIDES, [...path, 'hinge'], field('sectionHinge', p)))
    out.hinge = c.hinge;
  const countField = field('sectionDoorCount', p);
  if (c.doorCount !== undefined && check.oneOf(c.doorCount, DOOR_COUNTS, [...path, 'doorCount'], countField))
    out.doorCount = c.doorCount;
  if (check.array(c.zones, [...path, 'zones'], field('zones', p), 1, MAX_ITEMS))
    out.zones = c.zones.map((z, j) => normalizeZone(z, i, j, check, kinds));
  return out;
}

/**
 * Поле sections: перевірка + нормалізація (невідомі поля відкидаються). undefined — поле з помилкою.
 * @param {any} sections
 * @param {import('../validate.js').Checker} check
 * @param {{ zoneTypes: string[], countable: string[], extraFields?: Function }} kinds види зон типу і ті, що мають
 *   кількість; extraFields(zone, out, path, params, check) — власні поля зони типу
 */
export function normalizeSections(sections, check, kinds) {
  if (!check.array(sections, ['sections'], field('sections'), 1, MAX_ITEMS)) return undefined;
  return sections.map((c, i) => normalizeSection(c, i, check, kinds));
}
