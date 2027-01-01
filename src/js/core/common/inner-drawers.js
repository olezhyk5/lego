import { T, GAP } from '../../config/constants.js';
import { msg } from './msg.js';
import { drawerRuns } from './sections.js';
import { isBehindDoor, innerRecess } from './overlay-fronts.js';
import { drawerWarnings, drawerDepth } from './drawers.js';
import { runnerOf } from './runners.js';

// Шухляди за розпашними дверима (вкладні фасади, поле door у зони шухляд). Щоб шухляда висувалась повз відчинені
// двері, з боку петель ставлять додаткову стінку на висоту ряду шухляд: якщо в ряду є петля — з відступом
// HINGE_OFFSET від боковини чи перегородки (проміжок 50 мм + стінка), інакше впритул. Фасади накладаються на стінку,
// а сама вона стоїть за ними: втоплена на innerRecess + товщину фасаду. Ряд — зони шухляд без полиць між ними.

export const DRAWER_SPACER = 'part.drawerSpacer';
const HINGE_GAP = 50; // проміжок між боковиною чи перегородкою і стінкою, мм
export const HINGE_OFFSET = HINGE_GAP + T; // від боковини чи перегородки до внутрішньої грані стінки, мм
const HINGE_REACH = 22; // пів висоти планки петлі, мм

/**
 * Звужує зони шухляд за дверима (z.opening, фасади) і записує стінки секції в c.spacers
 * @param {any} s проєкт
 * @param {any[]} secs секції з layoutSections
 * @param {import('./doors.js').Door[]} doors
 * @param {any[]} warns
 */
export function fitInnerDrawers(s, secs, doors, warns) {
  secs.forEach(c => {
    c.spacers = [];
    drawerRuns(c).forEach(run => {
      const zones = c.zones.filter(z => z.type === 'drawers' && z.top <= run.top && z.bottom >= run.bottom);
      const behind = zones.filter(isBehindDoor);
      if (!behind.length) return;
      const covering = doors.filter(d => d.sec === c.i && behind.some(z => d.y < z.top && d.y + d.h > z.bottom));
      const inRun = y => y > run.bottom - HINGE_REACH && y < run.top + HINGE_REACH;
      const offset = side => {
        const own = covering.filter(d => d.side === side);
        if (!own.length) return 0;
        return own.some(d => d.hinges.some(inRun)) ? HINGE_OFFSET : T;
      };
      const left = offset('left');
      const right = offset('right');
      // спільна глибина ряду, щоб фасади йшли в одній площині
      const recess = Math.max(...behind.map(z => innerRecess(z.handle)));
      const front = Math.min(...behind.map(z => z.drawerD + innerRecess(z.handle))) - recess;
      const wall = x => c.spacers.push({ x, y: run.bottom, h: run.top - run.bottom, recess: recess + T });
      if (left) wall(c.x + left - T);
      if (right) wall(c.x + c.w - right);
      const opening = { x: c.x + left, w: c.w - left - right };
      // фасад накриває стінку до її зовнішньої грані
      const x0 = c.x + (left ? left - T : 0) + GAP;
      const x1 = c.x + c.w - (right ? right - T : 0) - GAP;
      zones.forEach(z => {
        z.opening = opening;
        z.fronts = z.fronts.map(f => ({ ...f, x: x0, w: x1 - x0 }));
        if (isBehindDoor(z)) z.drawerD = front;
        const name = msg('zone.name', { n: c.i + 1, z: c.zones.indexOf(z) + 1 });
        const depth = drawerDepth(z.drawerD);
        warns.push(...drawerWarnings({ name, frontW: x1 - x0, depth, runner: runnerOf(s) }));
      });
    });
  });
}

/**
 * @param {import('./parts-builder.js').PartsBuilder} P
 * @param {{ secs: any[] }} L
 * @param {number} inD глибина наповнення
 */
export function addSpacerParts(P, L, inD) {
  L.secs.forEach(c => c.spacers?.forEach(w => P.panel(DRAWER_SPACER, w.h, inD - w.recess, 1)));
}

/**
 * @param {import('./geometry-builder.js').GeometryBuilder} G
 * @param {{ secs: any[] }} L
 * @param {number} D глибина наповнення
 */
export function addSpacerGeometry(G, L, D) {
  L.secs.forEach(c => c.spacers?.forEach(w => G.panel(DRAWER_SPACER, 'wood', w.x, w.y, 0, T, w.h, D - w.recess)));
}
