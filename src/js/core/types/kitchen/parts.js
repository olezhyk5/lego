import { T, SHELF_SETBACK, PLINTH_GAP } from '../../../config/constants.js';
import { round } from '../../../utils/helpers.js';
import { partsBuilder } from '../../common/parts-builder.js';
import { msg } from '../../common/msg.js';
import { drawerBox, drawerFrontHoles, addDrawerParts } from '../../common/drawers.js';
import { runnerOf } from '../../common/runners.js';
import { legCount, addLegParts } from '../../common/legs.js';
import { isNiche, isTall, hingesFor } from './base-module.js';
import { RAIL_W } from './constants.js';
import { L_SHAPE_LEGS } from './corner-geometry.js';
import { wallClips } from './clips.js';
import { addHingeParts } from '../../common/hinges.js';
import { isPush, addHandleParts } from '../../common/opening.js';
import { drawerHandleOf } from '../../common/drawer-handles.js';
import { isHinged } from './doors.js';
import { addRemovableShelfParts } from '../../common/removable-shelves.js';

const HANGERS = 2; // навіси на верхній модуль

// Видимі торці боковин (сторони — core/common/edges.js)
/** @type {import('../../common/edges.js').EdgeSide[]} */
const UNDER_WORKTOP = ['a1']; // верх закриває стільниця
/** @type {import('../../common/edges.js').EdgeSide[]} */
const HANGING = ['a1', 'b1', 'b2']; // верхній модуль видно знизу

const hingedOf = fronts => fronts.filter(isHinged).map(f => ({ mount: 'overlay', count: f.door.hinges.length }));

// Петлі дверей і ручки (чи штовхачі дверей) фасадів модуля
function addFrontHardware(P, s, fronts) {
  const push = isPush(s);
  const hinged = hingedOf(fronts);
  if (hinged.length) addHingeParts(P, hinged, push);
  const drawers = fronts.filter(f => f.key === 'part.drawerFront' && drawerHandleOf(s, f) === 'handle').length;
  // push-to-open прибирає ручки лише з дверей; техніка — завжди з ручками
  const handled = fronts.filter(f => f.key !== 'part.drawerFront' && (!push || !isHinged(f))).length;
  if (handled) addHandleParts(P, handled);
  if (drawers) addHandleParts(P, drawers, { drawer: true });
}

// Г-подібний модуль: дно й полиці — заготовки з вирізом, царги й задні стінки — по обох стінах
// Видимі торці дна й полиць — у вирізі, вздовж обох стін: кромку записано на торці заготовки, тож метраж із запасом.
function addLShapeParts(P, s, c) {
  P.edgedPanel('part.side', s.H, s.D, 2, UNDER_WORKTOP);
  const blankA = c.a - T;
  const blankB = c.b - T;
  P.edgedPanel('part.bottom', blankA, blankB, 1, ['a1', 'b1']);
  P.edgedPanel('part.shelf', blankA, blankB, c.shelves.length, ['a1', 'b1']);
  P.panel('part.rail', c.a - T, RAIL_W, 1);
  P.panel('part.rail', c.b - T - RAIL_W, RAIL_W, 1);
  P.panel('part.rail', c.a - T - s.D, RAIL_W, 1);
  P.panel('part.rail', c.b - T - s.D + RAIL_W, RAIL_W, 1);
  P.panel('part.back', s.H - 4, c.a - 4, 1, 'hardboard');
  P.panel('part.back', s.H - 4, c.b - 4, 1, 'hardboard');
  c.doors.forEach(d => P.panel('part.door', Math.max(d.w, d.d), c.doorH, 1));
}

// Корпус пенала або холодильника: боковини від ніжок до верху, дно, кришка, полиці між зонами
function addTallCarcass(P, m) {
  const inner = m.w - 2 * T;
  P.panel('part.side', m.h, m.depth, 2);
  P.panel('part.bottom', inner, m.depth, 1);
  P.panel('part.top', inner, m.depth, 1);
  P.panel(
    'part.zoneShelf',
    inner,
    m.depth - SHELF_SETBACK,
    m.type === 'tall' ? m.dividers.length : m.yShelf === null ? 0 : 1,
  );
}

function addUpperParts(P, m, up) {
  if (m.type === 'gap') return;
  const inner = m.w - 2 * T;
  P.edgedPanel('part.side', up.H, up.D, 2, HANGING);
  P.panel('part.bottom', inner, up.D, 1);
  P.panel('part.top', inner, up.D, 1);
  P.panel('part.shelf', inner, up.D - SHELF_SETBACK, m.shelves.length);
  m.fronts.forEach(f => P.panel(f.key, f.w, f.h, 1));
  P.panel('part.back', up.H - 4, m.w - 4, 1, 'hardboard');
}

// Специфікація кухні (формат — PartsList у core/types.js).
// Кожна плита має рівно один бокс у geometry.js (перевіряє core/registry.test.js).
export function partsList(s, L) {
  const P = partsBuilder();
  const inner = m => m.w - 2 * T;
  const blinds = L.corners.filter(c => c.type === 'blind');
  const lShapes = L.corners.filter(c => c.type === 'lShape');
  const cabinets = [...L.modules.filter(m => !isNiche(m) && !isTall(m)), ...blinds];
  const withFronts = [...L.modules, ...blinds];
  cabinets.forEach(m => {
    P.edgedPanel('part.side', s.H, s.D, 2, UNDER_WORKTOP);
    P.panel('part.bottom', inner(m), s.D, 1);
    P.panel('part.rail', inner(m), RAIL_W, 2);
  });
  L.modules.filter(isTall).forEach(m => addTallCarcass(P, m));
  // додаткові боковини ніші: від підлоги до стільниці
  L.modules.forEach(m => P.edgedPanel('part.side', s.legs + s.H, s.D, m.endSides.length, UNDER_WORKTOP));
  withFronts.forEach(m => {
    P.panel('part.shelf', inner(m), m.depth - SHELF_SETBACK, m.shelves.length);
    if (m.removableShelves) addRemovableShelfParts(P, inner(m), m.depth - SHELF_SETBACK, m.removableShelves.length);
  });
  // фасад шухляди — з отворами під шурупи до корпусу шухляди
  const drawerOf = (m, f) =>
    drawerBox(inner(m), f.h, m.depth, runnerOf(s), drawerHandleOf(s, f) === 'none' ? f.h : undefined);
  withFronts.forEach(m =>
    m.fronts.forEach(f =>
      f.key === 'part.drawerFront'
        ? P.drilledPanel(f.key, f.w, f.h, 1, drawerFrontHoles(f.w, drawerOf(m, f)))
        : P.panel(f.key, f.w, f.h, 1),
    ),
  );
  withFronts.forEach(m =>
    m.fronts
      .filter(f => f.key === 'part.drawerFront')
      .forEach(f => addDrawerParts(P, drawerOf(m, f), 1, { push: drawerHandleOf(s, f) === 'push' })),
  );
  blinds.forEach(c => c.fillers.forEach(f => P.panel('part.filler', Math.max(f.w, f.d), s.H, 1)));
  lShapes.forEach(c => addLShapeParts(P, s, c));
  // боковин до підлоги немає, тож торці цоколя по краях ряду видно
  if (s.legs > PLINTH_GAP)
    L.walls.forEach(w =>
      w.plinths.forEach(p => P.edgedPanel('part.plinth', p.w, s.legs - PLINTH_GAP, 1, ['b1', 'b2'])),
    );
  L.walls.forEach(w => w.worktops.forEach(p => P.panel('part.worktop', p.w, p.d, 1, 'worktop', p.t)));
  cabinets.forEach(m => P.panel('part.back', s.H - 4, m.w - 4, 1, 'hardboard'));
  L.modules.filter(m => m.type === 'tall').forEach(m => P.panel('part.back', m.h - 4, m.w - 4, 1, 'hardboard'));
  L.uppers.forEach(m => addUpperParts(P, m, L.upper));

  withFronts.forEach(m => {
    addFrontHardware(P, s, m.fronts);
    if (m.type === 'sink') P.item('part.sink', msg('itemSize.sink', { w: round(m.w) }), 1);
    if (m.type === 'dishwasher') P.item('part.dishwasher', msg('itemSize.dishwasher', { w: round(m.niche.w) }), 1);
    if (m.type === 'fridge')
      P.item(
        'part.fridge',
        msg('itemSize.fridge', { w: round(m.niche.w), h: round(m.niche.h), d: round(m.niche.d) }),
        1,
      );
    (m.appliances || []).forEach(a =>
      P.item(a.key, msg('itemSize.appliance', { w: round(inner(m)), h: round(a.nicheH), d: round(m.depth) }), 1),
    );
  });
  lShapes.forEach(c => {
    // дві дверки-книжка — одна ручка чи штовхач
    if (isPush(s)) P.item('part.pushLatch', msg('itemSize.pushLatch'), 1);
    else addHandleParts(P, 1);
    P.item('part.hinge', msg('itemSize.hinge'), 2 * hingesFor(c.doorH));
  });
  L.uppers.forEach(m => {
    addFrontHardware(P, s, m.fronts);
    if (m.type !== 'gap') P.item('part.hanger', msg('itemSize.hanger'), HANGERS);
  });
  const legs = withFronts.reduce((n, m) => n + legCount(m.legs), 0) + (s.legs > 0 ? lShapes.length * L_SHAPE_LEGS : 0);
  const clips = s.legs > 0 ? L.walls.reduce((n, w, k) => n + wallClips(L, k, s.D).length, 0) : 0;
  addLegParts(P, s.legs, legs, clips);
  return P.result();
}

function moduleMsg(m) {
  const f = m.fronts[0];
  switch (m.type) {
    case 'doors':
      return msg('describe.moduleDoors', { cnt: m.cnt, w: round(f.w), h: round(f.h) });
    case 'drawers':
      return msg('describe.moduleDrawers', { cnt: m.cnt, front: round(f.h) });
    case 'sink':
      return msg('describe.moduleSink', { cnt: m.cnt });
    case 'dishwasher':
      return msg('describe.moduleDishwasher', { w: round(f.w), h: round(f.h) });
    case 'open':
      return msg('describe.moduleOpen', { cnt: m.cnt });
    case 'tall':
      return msg('describe.moduleTall', { h: round(m.h), n: m.zones.length });
    case 'fridge':
      return msg('describe.moduleFridge', { w: round(m.niche.w), h: round(m.niche.h), d: round(m.niche.d) });
  }
  return null;
}

// Опис модулів: [{key, params, children}]
export function describe(s, L) {
  const rows = L.modules.map(m => ({
    key: 'describe.module',
    params: { n: m.i + 1, w: round(m.w) },
    children: [moduleMsg(m)].filter(Boolean),
  }));
  L.corners.forEach(c =>
    rows.push({
      key: 'describe.corner',
      params: { n: c.no, w: round(c.len) },
      children: [
        c.type === 'blind'
          ? msg('describe.cornerBlind', { w: round(c.fronts[0].w) })
          : msg('describe.cornerLShape', { a: round(c.a), b: round(c.b) }),
      ],
    }),
  );
  L.uppers
    .filter(m => m.type !== 'gap')
    .forEach(m =>
      rows.push({
        key: 'describe.upper',
        params: { n: m.i + 1, w: round(m.w) },
        children: [moduleMsg(m)].filter(Boolean),
      }),
    );
  return rows;
}

// Шапка CSV: [{label, value}]
export function summary(s, L) {
  const wt = L.worktopSpec;
  const rows = [
    {
      label: msg('export.overall'),
      value: `${round(L.bounds.W)} × ${round(L.bounds.H)} × ${round(L.bounds.D)}`,
    },
    { label: msg('export.kitchenCarcass'), value: `${s.H} × ${s.D}` },
    { label: msg('export.legs'), value: s.legs },
    {
      label: msg('export.worktop'),
      value: msg('export.worktopValue', { t: wt.t, front: wt.front, left: wt.left, right: wt.right }),
    },
  ];
  if (L.uppers.length)
    rows.push({
      label: msg('export.upper'),
      value: msg('export.upperValue', { h: L.upper.H, d: L.upper.D, gap: L.upper.gap }),
    });
  return rows;
}
