import { T, GAP } from '../../config/constants.js';
import { DRAWER_HANDLE_D } from './drawer-handles.js';

// Краї дверей і накладних фасадів шухляд, коли двері лише на окремих зонах. Де поруч нічого накладного немає,
// фасад перекриває боковину, перегородку, полицю, кришку чи дно повністю, крім OVERLAY_REVEAL. Де з того боку
// двері чи накладний фасад, плиту ділять навпіл, між фасадами — GAP.

export const OVERLAY_REVEAL = 2; // від зовнішнього краю плити до краю фасаду, мм

const MIN_INNER_RECESS = 25;
const HANDLE_CLEARANCE = 15; // запас між ручкою та дверима

/**
 * Втоплення фасадів шухляд за дверима від наповнення, щоб ручка не впиралась у двері, мм
 * @param {string} handle ручки шухляд (drawer-handles.js)
 */
export const innerRecess = handle =>
  Math.max(MIN_INNER_RECESS, handle === 'handle' ? DRAWER_HANDLE_D + HANDLE_CLEARANCE : 0);

/** Чи сховані шухляди зони за дверима: вкладні фасади й поле door */
export const isBehindDoor = z => z.type === 'drawers' && !z.overlay && Boolean(z.door);

/** Чи закриває зону накладний фасад: двері або накладні шухляди */
export const covered = z => Boolean(z && (z.door || (z.type === 'drawers' && z.overlay)));

// Чи є в сусідній секції накладне на висоті bottom…top (полиця між ними й кути теж рахуються)
export const coveredBeside = (sec, bottom, top) =>
  sec.zones.some(n => covered(n) && n.top >= bottom - T && n.bottom <= top + T);

/**
 * Краї фасаду, що закриває зони from…to секції i
 * @param {any[]} secs секції з layoutSections
 * @param {number} i секція
 * @param {number} from верхня зона фасаду
 * @param {number} to нижня зона фасаду
 * @param {{ W: number, edge: number, framed: boolean, hi: number, bottomY: number,
 *   topDoor: boolean, topZone: { bottom: number } | null }} o edge — край дверей від зовнішньої площини боковини;
 *   hi — верх дверей секцій
 * @returns {{ x0: number, x1: number, bottom: number, top: number, sharedLeft: boolean, sharedRight: boolean }}
 *   sharedLeft, sharedRight — перегородку з того боку ділять із сусіднім фасадом
 */
export function frontBounds(secs, i, from, to, o) {
  const c = secs[i];
  const first = c.zones[from];
  const last = c.zones[to];
  // боковина: видима (framed) — фасад усередині неї
  const side = o.framed ? o.edge : OVERLAY_REVEAL;
  // на стику корпусів боковину ділити нема з ким: кожен фасад перекриває свою
  const sharedLeft = i > 0 && !c.seamLeft && coveredBeside(secs[i - 1], last.bottom, first.top);
  const sharedRight = i < secs.length - 1 && !c.seamRight && coveredBeside(secs[i + 1], last.bottom, first.top);
  const x0 = i === 0 ? side : sharedLeft ? c.x - T / 2 + GAP / 2 : c.x - T + OVERLAY_REVEAL;
  const x1 =
    i === secs.length - 1 ? o.W - side : sharedRight ? c.x + c.w + T / 2 - GAP / 2 : c.x + c.w + T - OVERLAY_REVEAL;

  const above = c.zones[from - 1];
  const below = c.zones[to + 1];
  let top;
  if (above) {
    // суцільний ряд шухляд без полиці: половина зазору
    if (!above.shelfBelow) top = first.top - GAP / 2;
    else top = covered(above) ? first.top + T / 2 - GAP / 2 : first.top + T - OVERLAY_REVEAL;
  } else if (o.topZone && !o.topDoor) top = o.topZone.bottom - OVERLAY_REVEAL;
  // під дверима верхньої зони — половина її полиці, інакше — як верх дверей
  else top = o.hi;

  let bottom;
  if (!below) bottom = o.bottomY + OVERLAY_REVEAL;
  else if (!last.shelfBelow) bottom = last.bottom + GAP / 2;
  else bottom = covered(below) ? last.bottom - T / 2 + GAP / 2 : last.bottom - T + OVERLAY_REVEAL;

  return { x0, x1, bottom, top, sharedLeft, sharedRight };
}
