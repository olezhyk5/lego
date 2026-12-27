// Накопичує кроки інструкції: деталі й фурнітура — індекси рядків специфікації з кількістю, бокси — індекси геометрії.

/** @typedef {{ row: number, q: number }} StepRef */

/**
 * @param {import('../types.js').Geometry} G
 * @param {import('../types.js').PartsList} P
 * @param {Map<number, number>} rowOf індекс боксу → рядок плити
 */
export function stepList(G, P, rowOf) {
  const steps = [];
  const items = (...keys) => P.items.flatMap((i, row) => (keys.includes(i.key) ? [{ row, q: i.q }] : []));
  const panels = list => {
    const q = new Map();
    list.forEach(i => {
      const row = rowOf.get(i);
      if (row !== undefined) q.set(row, (q.get(row) ?? 0) + (G.boxes[i].stack ?? 1));
    });
    return [...q].sort(([a], [b]) => a - b).map(([row, n]) => ({ row, q: n }));
  };
  return {
    steps,
    items,
    panels,
    /** q штук із першого рядка фурнітури key */
    share: (key, q) =>
      q
        ? items(key)
            .slice(0, 1)
            .map(i => ({ ...i, q }))
        : [],
    find: test => G.boxes.flatMap((b, i) => (b.kind === 'panel' && test(b, i) ? [i] : [])),
    rodsOf: (...keys) => G.rods.flatMap((r, i) => (keys.includes(r.key) ? [i] : [])),
    /**
     * @param {string} id
     * @param {Record<string, any>} options need === 0 / false — крок не потрібен; решта — поля кроку
     */
    add(id, { need = true, ...step }) {
      if (need) steps.push({ id, panels: [], items: [], show: [], highlight: [], rods: [], view: 'front', ...step });
    },
    /** Усе зі специфікації, що не потрапило в жоден крок, — щоб комплектація в кроках була повною */
    addLeftovers() {
      const used = (field, row) =>
        steps.reduce((n, s) => n + s[field].reduce((m, r) => m + (r.row === row ? r.q : 0), 0), 0);
      const rest = (list, field) =>
        list.flatMap((e, row) => (e.q > used(field, row) ? [{ row, q: e.q - used(field, row) }] : []));
      const left = { panels: rest(P.panels, 'panels'), items: rest(P.items, 'items') };
      if (left.panels.length || left.items.length) this.add('other', left);
    },
  };
}
