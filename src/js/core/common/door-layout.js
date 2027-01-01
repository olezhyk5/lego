import { T, GAP } from '../../config/constants.js';
import { round } from '../../utils/helpers.js';
import { msg } from './msg.js';
import { GRIP_GAP } from './drawer-handles.js';
import { frontBounds, covered, OVERLAY_REVEAL } from './overlay-fronts.js';
import { DOOR_MAX_W, DOOR_MAX_H, DOOR_MIN_H, doorGroups, leafCount, countWarnings, leaves } from './doors.js';
import { hingeLevels, shelfSpans } from './hinges.js';

// Розкладка дверей: де стоять двері секцій, накладні фасади шухляд і двері спільної верхньої зони

/**
 * Двері секцій і спільної верхньої зони. Фасади накладних зон шухляд (z.fronts, z.front; усіх — за mode 'all',
 * інакше з overlay) замінює на накладні: їхні корпуси шухляд (boxY, boxH) лишаються на місці.
 * @param {any[]} secs секції з layoutSections
 * @param {{ W: number, bottomY: number, topY: number, framed: boolean,
 *   inD: number, sideFront: number, mode: 'all' | 'zones', topZone?: { bottom: number, hingeSide?: string, hasDoors?: boolean, autoSingle?: boolean } | null,
 *   topDoor?: boolean, topHinge?: 'left' | 'right', topCount?: number, seam?: number | null }} o bottomY — низ дна, topY — верх дверей;
 *   framed — двері всередині боковин; inD, sideFront — передні краї перегородок і боковин (z);
 *   mode — doorMode(s), topDoor — двері спільної верхньої зони в режимі 'zones', topHinge — сторона її петель,
 *   topCount — вибрана кількість її дверей; seam — площина стику корпусів (core/common/split.js): двері з обох боків
 *   перекривають кожні свою боковину, верхня зона — двері на кожен корпус.
 *   Секції й topZone з дверима отримують hasDoors і autoSingle (за «Авто» є одинарні двері), з одинарними —
 *   hingeSide, сторону їх петель
 * @param {any[]} warns
 * @returns {import('./doors.js').Door[]}
 */
export function hingedDoors(secs, o, warns) {
  const { W, bottomY, topY, framed, inD, sideFront, mode, topZone = null, topDoor = false, topHinge, topCount } = o;
  const { seam = null } = o;
  const edge = framed ? T + GAP : OVERLAY_REVEAL; // від зовнішньої площини боковини
  const onSide = framed ? 'inset' : 'overlay';
  const lo = bottomY + OVERLAY_REVEAL;
  // верх дверей секцій: під спільною верхньою зоною — половина її полиці
  const hi = topZone ? topZone.bottom - T / 2 - GAP / 2 : topY;
  const last = secs.length - 1;
  const doors = [];
  /** @type {Map<number, { y: number, side: string }[]>} петлі на перегородках: за номером перегородки */
  const onDivider = new Map();
  // боковина чи перегородка під планки дверей секції i з боку side
  const wallOf = (i, side) => {
    const c = secs[i];
    const outer = side === 'left' ? i === 0 : i === last;
    return { x: side === 'left' ? c.x : c.x + c.w, front: outer ? sideFront : inD };
  };
  const place = (door, i, spans, name) => {
    const k = door.side === 'left' ? i - 1 : i;
    const atSeam = door.side === 'left' ? secs[i].seamLeft : secs[i].seamRight;
    const shared = k >= 0 && k < last && !atSeam;
    const taken = shared ? (onDivider.get(k) ?? []).filter(o => o.side !== door.side).map(o => o.y) : [];
    const { ys, blocked } = hingeLevels(door, spans, taken);
    if (blocked) warns.push(msg('check.hingeBlocked', { name }));
    if (shared) onDivider.set(k, [...(onDivider.get(k) ?? []), ...ys.map(y => ({ y, side: door.side }))]);
    door.hinges = ys;
  };

  const bounds = { W, edge, framed, hi, bottomY, topZone, topDoor };

  secs.forEach((c, i) => {
    const x0 = i === 0 ? edge : c.seamLeft ? c.x - T + OVERLAY_REVEAL : c.x - T / 2 + GAP / 2;
    const x1 = i === last ? W - edge : c.x + c.w + (c.seamRight ? T - OVERLAY_REVEAL : T / 2 - GAP / 2);
    const hinge = c.hinge ?? (i === last && i > 0 ? 'right' : 'left');
    const name = msg('section.name', { n: i + 1 });
    // двері на ширину left…right; shared — боки, де перегородку ділять із сусідніми дверима (петля напівнакладна)
    const add = (top, bottom, { left = x0, right = x1, sharedLeft = true, sharedRight = true } = {}) => {
      if (top - bottom < 1) return;
      const mount = side => {
        if (side === 'left' ? i === 0 : i === last) return onSide;
        if (side === 'left' ? c.seamLeft : c.seamRight) return 'overlay';
        return (side === 'left' ? sharedLeft : sharedRight) ? 'half' : 'overlay';
      };
      const fit = leafCount(right - left, c.doorCount);
      const added = leaves(left, right, bottom, top, hinge, mount, fit.count);
      c.hasDoors = true;
      c.autoSingle ||= right - left <= DOOR_MAX_W;
      warns.push(...countWarnings(fit, c.doorCount, name, added[0].w));
      if (added[0].h < DOOR_MIN_H) warns.push(msg('check.doorLow', { name, h: round(added[0].h) }));
      if (added[0].h > DOOR_MAX_H) warns.push(msg('check.doorTall', { name, h: round(added[0].h) }));
      // вибрані одні широкі двері мають своє попередження
      if (added[0].w > DOOR_MAX_W && !(c.doorCount === 1 && added.length === 1))
        warns.push(msg('check.sectionDoorWide', { name, w: round(added[0].w) }));
      if (added.length === 1) c.hingeSide = hinge;
      added.forEach(d => {
        d.sec = i;
        d.wall = wallOf(i, d.side);
        place(d, i, shelfSpans(c), name);
      });
      doors.push(...added);
    };

    // верх і низ фасаду накладних шухляд за дверима на весь виріб: до середини полиці або до кришки / дна
    const topOf = j => (j === 0 ? hi : c.zones[j].top + (c.zones[j - 1].shelfBelow ? T / 2 : 0) - GAP / 2);
    const bottomOf = j =>
      j === c.zones.length - 1 ? lo : c.zones[j].bottom - (c.zones[j].shelfBelow ? T / 2 : 0) + GAP / 2;

    let cursor = hi;
    c.zones.forEach((z, j) => {
      if (z.type !== 'drawers' || (mode !== 'all' && !z.overlay)) return;
      // на весь виріб сусідні всюди двері, тож фасад — у їхніх межах
      const b = mode === 'all' ? { x0, x1, top: topOf(j), bottom: bottomOf(j) } : frontBounds(secs, i, j, j, bounds);
      if (mode === 'all') add(cursor, b.top + GAP);
      cursor = b.bottom - GAP;
      // без ручок: під плитою чи фасадом над шухлядами лишається просвіт GRIP_GAP
      const grip = z.handle === 'none';
      const between = grip ? GRIP_GAP : GAP;
      const joined = j > 0 && !c.zones[j - 1].shelfBelow;
      const top = !grip ? b.top : joined ? b.top - (GRIP_GAP - GAP) : z.top - GRIP_GAP;
      const h = (top - b.bottom - (z.cnt - 1) * between) / z.cnt;
      z.fronts = z.fronts.map((f, k) => ({ ...f, x: b.x0, w: b.x1 - b.x0, y: b.bottom + (h + between) * k, h }));
      z.front = h;
    });
    if (mode === 'all') add(cursor, lo);
    else
      doorGroups(c.zones).forEach(([from, to]) => {
        const b = frontBounds(secs, i, from, to, bounds);
        add(b.top, b.bottom, { ...b, left: b.x0, right: b.x1 });
      });
  });

  // верхня зона без перегородок: петлі — лише на боковинах, тож дверей не більше двох
  if (topZone && (mode === 'all' || topDoor)) {
    // під верхніми дверима жодних фасадів — вони перекривають полицю повністю, крім OVERLAY_REVEAL
    const shared = mode === 'all' || secs.some(c => covered(c.zones[0]));
    const y0 = shared ? topZone.bottom - T / 2 + GAP / 2 : topZone.bottom - T + OVERLAY_REVEAL;
    // у поділеному виробі — свої двері на кожен корпус: петлі на зовнішній або на стиковій боковині
    const halves = seam
      ? [
          { x0: edge, x1: seam - OVERLAY_REVEAL, hinge: 'left', left: null, right: seam - T },
          { x0: seam + OVERLAY_REVEAL, x1: W - edge, hinge: 'right', left: seam + T, right: null },
        ]
      : [{ x0: edge, x1: W - edge, hinge: 'left', left: null, right: null }];
    topZone.hasDoors = true;
    halves.forEach(half => {
      const hinge = topHinge ?? /** @type {import('./doors.js').Door['side']} */ (half.hinge);
      const fit = leafCount(half.x1 - half.x0, topCount);
      const atSeam = side => half[side] !== null;
      const mount = side => (atSeam(side) ? 'overlay' : onSide);
      const added = leaves(half.x0, half.x1, y0, topY, hinge, mount, fit.count);
      topZone.autoSingle ||= half.x1 - half.x0 <= DOOR_MAX_W;
      warns.push(...countWarnings(fit, topCount, msg('sidebar.topZone'), added[0].w));
      if (added.length === 1) topZone.hingeSide = hinge;
      if (added[0].w > DOOR_MAX_W && !(topCount === 1 && added.length === 1))
        warns.push(msg('check.topDoorWide', { w: round(added[0].w) }));
      added.forEach(d => {
        const inner = half[d.side];
        d.wall = inner === null ? { x: d.side === 'left' ? T : W - T, front: sideFront } : { x: inner, front: inD };
        d.hinges = hingeLevels(d, [], []).ys;
      });
      doors.push(...added);
    });
  }
  return doors;
}
