import { T, SHELF_SETBACK, PLINTH_GAP } from '../../../config/constants.js';
import { geometryBuilder, thickness } from '../../common/geometry-builder.js';
import { drawerBox, addDrawerGeometry } from '../../common/drawers.js';
import { runnerOf } from '../../common/runners.js';
import { LEG, legDepths, addLegGeometry, addClipGeometry } from '../../common/legs.js';
import { isNiche, isTall } from './base-module.js';
import { addSinkGeometry } from './sink.js';
import { addRemovableShelfGeometry } from '../../common/removable-shelves.js';
import { addLShapeGeometry } from './corner-geometry.js';
import { wallClips } from './clips.js';
import { placedBuilder } from './walls.js';
import { RAIL_W, PLINTH_SETBACK } from './constants.js';
import { addHingeBores, addHingeCups, addHingeArms } from '../../common/hinges.js';
import { OPEN_ANGLE } from '../../common/door-build.js';
import { isPush, addHandleBores, HANDLE_LEN } from '../../common/opening.js';
import { drawerHandleOf } from '../../common/drawer-handles.js';
import { isHinged, KITCHEN_CUP } from './doors.js';

// Розміри, потрібні лише для моделі (у специфікації їх немає), мм
const BACK_INSET = 2;
const HANDLE = { h: 12, d: 18, fromTop: 60 };
const DISHWASHER_CLEARANCE = 2; // техніка вужча за нішу з кожного боку
const FRIDGE_CLEARANCE = 2;
const APPLIANCE_INSET = 20; // техніка не доходить до задньої стінки
const APPLIANCE_GLASS = { side: 40, y: 0.15, h: 0.6 }; // скло дверцят техніки: відступ збоку, частки висоти

// Накладні фасади перед корпусом і ручки з отворами під гвинти; двері відчиняються й мають присадку петель,
// шухляди — з корпусом і напрямними
function addFronts(G, s, m, innerW, leftX) {
  const runner = runnerOf(s);
  const push = isPush(s);
  m.fronts.forEach(f => {
    const drawer = f.key === 'part.drawerFront';
    const add = () => {
      G.panel(f.key, 'front', f.x, f.y, m.depth, f.w, f.h, T);
      // двері — за settings.opening, шухляди — за своїм вибором; техніка відкривається за ручку
      if (drawer ? drawerHandleOf(s, f) !== 'handle' : push && isHinged(f)) return;
      const hw = Math.min(HANDLE_LEN, f.w - 20);
      const hy = f.handleY ?? (drawer ? f.y + f.h * 0.62 : f.y + f.h - HANDLE.fromTop);
      const cx = f.x + f.w / 2;
      G.hardware('part.handle', 'handle', cx - hw / 2, hy, m.depth + T, hw, HANDLE.h, HANDLE.d);
      addHandleBores(G, cx, hy + HANDLE.h / 2, m.depth);
      if (drawer) addHandleBores(G, cx, hy + HANDLE.h / 2, m.depth - T);
    };
    if (drawer) {
      const lip = drawerHandleOf(s, f) === 'none' ? f.h : undefined;
      addDrawerGeometry(G, drawerBox(innerW, f.h, m.depth, runner, lip), leftX, f.y, m.depth, add);
    } else if (f.door) addKitchenDoor(G, m, f, add);
    else add();
  });
}

// Двері: відчиняються навколо петель; планки — на боковині власного модуля з того ж боку
function addKitchenDoor(G, m, f, add) {
  const left = f.door.side === 'left';
  const front = m.depth + T;
  const wall = { x: left ? m.x + T : m.x + m.w - T, front: m.depth };
  const door = { ...f, ...f.door, mount: 'overlay', cup: KITCHEN_CUP, wall };
  G.swinging({ x: left ? f.x : f.x + f.w, z: front, angle: left ? -OPEN_ANGLE : OPEN_ANGLE }, () => {
    add();
    addHingeCups(G, door, front);
  });
  addHingeArms(G, door, front);
  addHingeBores(G, door, front);
}

function addBack(G, m) {
  const backT = thickness('hardboard');
  G.panel('part.back', 'back', m.x + BACK_INSET, m.y0 + BACK_INSET, -backT, m.w - 4, m.h - 4, backT, 'hardboard');
}

// Ніжки модуля під його дном (між боковинами)
const addLegs = (G, s, m) =>
  addLegGeometry(G, m.legs, s.legs, m.depth - PLINTH_SETBACK - T, { x0: m.x + T, x1: m.x + m.w - T, depth: m.depth });

// Звичайний корпус: боковини, дно, царги під стільницею (також глухий кутовий)
function addCabinet(G, s, m) {
  const { x, y0 } = m;
  const inner = m.w - 2 * T;
  const yTop = y0 + s.H;
  G.panel('part.side', 'wood', x, y0, 0, T, s.H, s.D);
  G.panel('part.side', 'wood', x + m.w - T, y0, 0, T, s.H, s.D);
  G.panel('part.bottom', 'wood', x + T, y0, 0, inner, T, s.D);
  G.panel('part.rail', 'wood', x + T, yTop - T, 0, inner, T, RAIL_W);
  G.panel('part.rail', 'wood', x + T, yTop - T, s.D - RAIL_W, inner, T, RAIL_W);
  addBack(G, m);
}

// Високий корпус: боковини, дно, кришка; пенал — із задньою стінкою й технікою, холодильник — без задньої
function addTallCarcass(G, m) {
  const { x, y0, h, depth } = m;
  const inner = m.w - 2 * T;
  G.panel('part.side', 'wood', x, y0, 0, T, h, depth);
  G.panel('part.side', 'wood', x + m.w - T, y0, 0, T, h, depth);
  G.panel('part.bottom', 'wood', x + T, y0, 0, inner, T, depth);
  G.panel('part.top', 'wood', x + T, y0 + h - T, 0, inner, T, depth);
  if (m.type === 'tall') {
    m.dividers.forEach(y => G.panel('part.zoneShelf', 'shelf', x + T, y, 0, inner, T, depth - SHELF_SETBACK));
    m.appliances.forEach(a => {
      G.hardware(a.key, 'steel', a.x, a.y, APPLIANCE_INSET, a.w, a.h, depth + T - APPLIANCE_INSET);
      // темне скло дверцят, щоб техніку було видно окремо
      const { side, y, h } = APPLIANCE_GLASS;
      G.hardware(a.key, 'handle', a.x + side, a.y + a.h * y, depth + T, a.w - 2 * side, a.h * h, 1);
    });
    addBack(G, m);
    return;
  }
  if (m.yShelf !== null) G.panel('part.zoneShelf', 'shelf', x + T, m.yShelf, 0, inner, T, depth - SHELF_SETBACK);
  const c = FRIDGE_CLEARANCE;
  G.hardware('part.fridge', 'handle', m.niche.x + c, y0 + T, 0, m.niche.w - 2 * c, m.niche.h - c, depth);
}

function addModule(G, s, L, m, holes) {
  const yTop = L.y0 + s.H;
  if (isNiche(m)) {
    // техніка на підлозі, за цокольною планкою; фасад (нижче) — на її дверці
    const depth = s.D - PLINTH_SETBACK - T;
    const c = DISHWASHER_CLEARANCE;
    G.hardware('part.dishwasher', 'handle', m.niche.x + c, 0, 0, m.niche.w - 2 * c, yTop, depth);
    m.endSides.forEach(sx => G.panel('part.side', 'wood', sx, 0, 0, T, yTop, s.D));
  } else if (isTall(m)) {
    addTallCarcass(G, m);
  } else {
    addCabinet(G, s, m);
  }
  const inner = m.w - 2 * T;
  m.shelves.forEach(y => G.panel('part.shelf', 'shelf', m.x + T, y, 0, inner, T, m.depth - SHELF_SETBACK));
  m.removableShelves?.forEach(y =>
    addRemovableShelfGeometry(G, { x: m.x + T, y, w: inner, depth: m.depth - SHELF_SETBACK }),
  );
  addFronts(G, s, m, inner, m.x + T);
  if (m.legs.length) addLegs(G, s, m);
  if (m.type === 'sink') holes.push(addSinkGeometry(G, { x: m.x, w: m.w, y: yTop + L.worktopSpec.t, D: s.D, H: s.H }));
}

function addUpper(G, s, L, m) {
  if (m.type === 'gap') return;
  const { H, D } = L.upper;
  const { x, y0 } = m;
  const inner = m.w - 2 * T;
  G.panel('part.side', 'wood', x, y0, 0, T, H, D);
  G.panel('part.side', 'wood', x + m.w - T, y0, 0, T, H, D);
  G.panel('part.bottom', 'wood', x + T, y0, 0, inner, T, D);
  G.panel('part.top', 'wood', x + T, y0 + H - T, 0, inner, T, D);
  m.shelves.forEach(y => G.panel('part.shelf', 'shelf', x + T, y, 0, inner, T, D - SHELF_SETBACK));
  addFronts(G, s, m, inner, x + T);
  addBack(G, m);
}

function addCorner(G, s, c) {
  if (c.type === 'lShape') return addLShapeGeometry(G, s, c);
  addCabinet(G, s, c);
  const inner = c.w - 2 * T;
  c.shelves.forEach(y => G.panel('part.shelf', 'shelf', c.x + T, y, 0, inner, T, s.D - SHELF_SETBACK));
  addFronts(G, s, c, inner, c.x + T);
  if (c.legs.length) addLegs(G, s, c);
  c.fillers.forEach(f => G.panel('part.filler', 'front', f.x, c.y0, f.z, f.w, s.H, f.d));
}

// Геометрія кухні без Three.js, у мм; формат і координати — Geometry у core/types.js.
export function modelGeometry(s, L) {
  const root = geometryBuilder();
  const yTop = L.y0 + s.H;
  L.walls.forEach((wall, k) => {
    const G = placedBuilder(root, wall.place);
    const holes = []; // вирізи під мийки в стільниці
    wall.modules.forEach(m => addModule(G, s, L, m, holes));
    if (wall.corner) addCorner(G, s, wall.corner);
    wall.uppers.forEach(m => addUpper(G, s, L, m));
    if (s.legs > 0) {
      const back = depth => depth - PLINTH_SETBACK - T; // задня площина планки
      // вісь передніх ніжок модуля з відступом крайніх ніжок fromEnd від боковин
      const frontLegZ = (depth, fromEnd) => legDepths(depth, back(depth), fromEnd).front + LEG / 2;
      const h = s.legs - PLINTH_GAP; // зазор від підлоги, як у корпусів
      if (h > 0) wall.plinths.forEach(p => G.panel('part.plinth', 'wood', p.x, PLINTH_GAP, back(p.depth), p.w, h, T));
      wallClips(L, k, s.D).forEach(c =>
        addClipGeometry(G, [c.x], PLINTH_GAP + h / 2, back(c.depth), frontLegZ(c.depth, c.fromEnd)),
      );
    }
    wall.worktops.forEach(p =>
      G.panel(
        'part.worktop',
        'worktop',
        p.x,
        yTop,
        0,
        p.w,
        p.t,
        p.d,
        'worktop',
        holes.filter(o => o.x >= p.x && o.x < p.x + p.w),
      ),
    );
  });
  return root.result();
}
