import { DEFAULT_MATERIAL, MATERIALS } from '../../config/materials.js';
import { round, deepEqual } from '../../utils/helpers.js';
import { defaultEdges, edgesOn } from './edges.js';

/** @typedef {import('../types.js').PartsList} PartsList */

// Збирач специфікації: однакові деталі (ключ + матеріал + розміри + товщина + кромка + отвори) зливаються в один рядок.
export function partsBuilder() {
  /** @type {import('../types.js').Panel[]} */
  const panels = [];
  /** @type {import('../types.js').Item[]} */
  const items = [];
  return {
    /**
     * Плита a × b мм, q штук; t потрапляє в рядок, лише коли відрізняється від товщини матеріалу.
     * edges — кромка торців (немає — defaultEdges у edges.js); holes — отвори присадки (порожньо — поля в рядку немає).
     * @param {import('../types.js').Hole[]} [holes]
     */
    panel(
      key,
      a,
      b,
      q,
      mat = DEFAULT_MATERIAL,
      t = MATERIALS[mat].t,
      edges = defaultEdges(key, mat),
      holes = [],
      grooves = [],
    ) {
      if (q <= 0) return;
      a = round(a);
      b = round(b);
      const own = t === MATERIALS[mat].t ? undefined : t;
      const f = panels.find(
        p =>
          p.key === key &&
          p.mat === mat &&
          p.a === a &&
          p.b === b &&
          p.t === own &&
          deepEqual(p.edges, edges) &&
          deepEqual(p.holes ?? [], holes) &&
          deepEqual(p.grooves ?? [], grooves),
      );
      f
        ? (f.q += q)
        : panels.push({
            key,
            mat,
            a,
            b,
            q,
            ...(own === undefined ? {} : { t: own }),
            edges: { ...edges },
            ...(holes.length ? { holes: holes.map(h => ({ ...h })) } : {}),
            ...(grooves.length ? { grooves: grooves.map(g => ({ ...g })) } : {}),
          });
    },
    /**
     * Плита ДСП типової товщини з кромкою за замовчуванням, отворами присадки й пазами.
     * @param {import('../types.js').Hole[]} holes
     * @param {import('../types.js').Groove[]} [grooves]
     */
    drilledPanel(key, a, b, q, holes, grooves) {
      this.panel(key, a, b, q, DEFAULT_MATERIAL, undefined, undefined, holes, grooves);
    },
    /**
     * Плита ДСП типової товщини з кромкою лише на торцях sides.
     * @param {import('./edges.js').EdgeSide[]} sides
     */
    edgedPanel(key, a, b, q, sides) {
      this.panel(key, a, b, q, DEFAULT_MATERIAL, undefined, edgesOn(sides));
    },
    /** Фурнітура / блок; size — {key, params}; color — колір, якщо деталь його має */
    item(key, size, q, color) {
      if (q <= 0) return;
      const id = JSON.stringify(size);
      const f = items.find(p => p.key === key && p.color === color && JSON.stringify(p.size) === id);
      f ? (f.q += q) : items.push({ key, size, q, ...(color ? { color } : {}) });
    },
    /** @returns {PartsList} */
    result: () => ({ panels, items }),
  };
}

/** @typedef {ReturnType<typeof partsBuilder>} PartsBuilder */
