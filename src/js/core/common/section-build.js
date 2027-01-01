import { T, SHELF_SETBACK } from '../../config/constants.js';
import { drawerBox, drawerFrontHoles, addDrawerParts, addDrawerGeometry } from './drawers.js';
import { thickness } from './geometry-builder.js';
import { JOIN_SIDE } from './split.js';
import { DRAWER_ZONE_BACK } from './back.js';
import { isRemovable, removableCount, addRemovableShelfParts, addRemovableShelfGeometry } from './removable-shelves.js';
import { addHandleParts, addHandleBores, HANDLE_LEN } from './opening.js';
import { DRAWER_HANDLE_D } from './drawer-handles.js';
import { drawerRuns } from './sections.js';

// Секції й зони в специфікацію та модель: полиці, шухляди, плити за шухлядами, перегородки

// Розміри, потрібні лише для моделі (у специфікації їх немає), мм
const HANDLE_H = 12;

// Без ручок: від низу корпусу шухляди до верху фасаду (найменше з зони, щоб корпуси були однакові)
const gripLip = z => (z.handle === 'none' ? Math.min(...z.fronts.map(f => f.y + f.h - f.boxY)) : undefined);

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
