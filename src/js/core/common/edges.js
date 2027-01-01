import { EDGES, MATERIALS, DEFAULT_MATERIAL } from '../../config/materials.js';
import { deepEqual } from '../../utils/helpers.js';

// Кромка торців плит. edges — { a1, a2, b1, b2 }: ключ з EDGES або null по кожному торцю.
// a1, a2 — два торці довжиною a; b1, b2 — довжиною b. Розміри плити в специфікації — готові, з кромкою.

/** @typedef {import('../types.js').Edges} Edges */

// Кромкуються лише видимі торці. Домовленість про сторони: a1 — передній торець (у стінок шухляди — верхній),
// a2 — протилежний; у боковини b1 — верхній, b2 — нижній; у боковини шухляди b1 — передній, b2 — задній.

/** @typedef {keyof Edges} EdgeSide */

/** @type {EdgeSide[]} */
const ALL_SIDES = ['a1', 'a2', 'b1', 'b2'];
/** @type {EdgeSide[]} */
const FRONT = ['a1'];

// Видимі торці за ключем деталі; деталі, якої тут немає (фасади, доборна планка), — усі чотири
/** @type {Record<string, EdgeSide[]>} */
const VISIBLE_SIDES = {
  'part.side': ['a1', 'b1'], // кришка між боковинами; ззаду — задня стінка, знизу — підлога
  'part.top': FRONT, // між боковинами
  'part.bottom': FRONT,
  'part.plinth': [], // між боковинами, під дном
  'part.divider': FRONT,
  'part.joinSide': FRONT,
  'part.topZoneShelf': FRONT,
  'part.drawerSpacer': FRONT,
  'part.zoneShelf': FRONT,
  'part.shelf': FRONT,
  'part.removableShelf': FRONT,
  'part.rail': FRONT,
  'part.drawerSide': ['a1', 'b2'], // a1 — верхній, b2 — задній: видно, коли шухляду знято
  'part.drawerWall': FRONT,
  'part.drawerWallFront': FRONT,
  'part.drawerBottom': [], // дно ДСП між боковинами й стінками: торців не видно
  'part.drawerZoneBack': [], // між боковинами / перегородками й полицями, ззаду — лише пласть
};

/**
 * Кромка матеріалу (MATERIALS[mat].edge, немає — без кромки) на торцях sides.
 * @param {EdgeSide[]} sides
 * @param {string} [mat]
 * @returns {Edges}
 */
export function edgesOn(sides, mat = DEFAULT_MATERIAL) {
  const on = side => (sides.includes(side) ? (MATERIALS[mat].edge ?? null) : null);
  return { a1: on('a1'), a2: on('a2'), b1: on('b1'), b2: on('b2') };
}

/**
 * Кромка за замовчуванням — на видимих торцях деталі. Інше розташування деталі передає кромку явно (edgesOn).
 * @param {string} key
 * @param {string} mat
 */
export const defaultEdges = (key, mat) => edgesOn(VISIBLE_SIDES[key] ?? ALL_SIDES, mat);

const edgeT = e => (e ? EDGES[e].t : 0);

/**
 * Розмір під розкрій: кромка торців довжиною a зменшує розмір b, і навпаки.
 * @param {import('../types.js').Panel} p
 */
export const cutSize = ({ a, b, edges }) => ({
  a: a - edgeT(edges.b1) - edgeT(edges.b2),
  b: b - edgeT(edges.a1) - edgeT(edges.a2),
});

/**
 * Довжини кромки однієї плити (на 1 шт.) за типами: [{edge, n, l}] — n торців довжиною l, мм.
 * @param {import('../types.js').Panel} p
 */
export function edgeRuns({ a, b, edges }) {
  /** @type {{ edge: string, n: number, l: number }[]} */
  const runs = [];
  /** @type {[keyof Edges, number][]} */
  const sides = [
    ['a1', a],
    ['a2', a],
    ['b1', b],
    ['b2', b],
  ];
  sides.forEach(([side, l]) => {
    const edge = edges[side];
    if (!edge) return;
    const f = runs.find(r => r.edge === edge && r.l === l);
    f ? (f.n += 1) : runs.push({ edge, n: 1, l });
  });
  return runs;
}

/**
 * Підсумок кромки за типами: [{edge, length}], length — погонні метри (до сотих), без запасу на обріз.
 * @param {import('../types.js').Panel[]} panels
 */
export function edgeTotals(panels) {
  return Object.keys(EDGES)
    .map(edge => {
      const mm = panels.reduce(
        (sum, p) => sum + p.q * edgeRuns(p).reduce((s, r) => s + (r.edge === edge ? r.n * r.l : 0), 0),
        0,
      );
      return { edge, length: Math.round(mm / 10) / 100 };
    })
    .filter(r => r.length > 0);
}

/**
 * Ключ кромки з EDGES за товщиною, мм; 0 або невідома товщина — без кромки (null).
 * @param {number} t
 */
export const edgeOfThickness = t => Object.keys(EDGES).find(k => EDGES[k].t === t) ?? null;

/**
 * Кромка за налаштуваннями проєкту: visible — товщина на видимих торцях, hidden — на невидимих, мм (0 — без кромки).
 * Видимі — торці, які кромкує специфікація типу; невидимі — решта. Лише плити матеріалів з кромкою (MATERIALS[mat].edge):
 * ДВП і стільниця лишаються без кромки. Плити, що після цього збіглися повністю, об'єднуються (q додається).
 * @param {import('../types.js').Panel[]} panels
 * @param {{ visible: number, hidden: number }} settings
 * @returns {import('../types.js').Panel[]}
 */
export function applyEdgeSettings(panels, { visible, hidden }) {
  const vis = edgeOfThickness(visible);
  const hid = edgeOfThickness(hidden);
  /** @type {import('../types.js').Panel[]} */
  const out = [];
  panels.forEach(p => {
    const edges = MATERIALS[p.mat].edge
      ? /** @type {Edges} */ (Object.fromEntries(ALL_SIDES.map(side => [side, p.edges[side] ? vis : hid])))
      : p.edges;
    const panel = { ...p, edges };
    const same = out.find(o => deepEqual({ ...o, q: 0 }, { ...panel, q: 0 }));
    same ? (same.q += panel.q) : out.push(panel);
  });
  return out;
}
