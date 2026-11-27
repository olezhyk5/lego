import { EDGES, MATERIALS } from '../../config/materials.js';

// Кромка торців плит. edges — { a1, a2, b1, b2 }: ключ з EDGES або null по кожному торцю.
// a1, a2 — два торці довжиною a; b1, b2 — довжиною b. Розміри плити в специфікації — готові, з кромкою.

/** @typedef {import('../types.js').Edges} Edges */

/**
 * Кромка за замовчуванням: усі торці — кромкою матеріалу (MATERIALS[mat].edge, немає — без кромки).
 * Боковина (part.side; a — висота, b — глибина) — без кромки по задньому торцю a2: він під задньою стінкою.
 * @param {string} key
 * @param {string} mat
 * @returns {Edges}
 */
export function defaultEdges(key, mat) {
  const e = MATERIALS[mat].edge ?? null;
  return { a1: e, a2: key === 'part.side' ? null : e, b1: e, b2: e };
}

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
