import { LEG, CLIP_W } from '../../common/legs.js';

/**
 * Осі кліпс цоколя на стіні k (у її координатах): навпроти кожної передньої ніжки, перед якою є цокольна планка.
 * Частину глухого кута закриває сусідня стіна, а ніжка у внутрішньому куті Г-подібного стоїть за кутом цоколя —
 * там кліпс немає.
 * @param {any} L розрахунок кухні
 * @param {number} k
 * @param {number} D глибина нижніх модулів
 * @returns {{ x: number, depth: number }[]}
 */
export function wallClips(L, k, D) {
  const { modules, corner, plinths } = L.walls[k];
  const prev = L.walls[k - 1]?.corner;
  const rows = [...modules, ...(corner?.type === 'blind' ? [corner] : [])].flatMap(m =>
    m.legs.map(x => ({ x: x + LEG / 2, depth: m.depth })),
  );
  // передні ніжки плечей Г-подібного модуля (corner-geometry.js): одна — на цій стіні, друга — на наступній
  if (corner?.type === 'lShape') rows.push({ x: corner.x + LEG * 1.5, depth: D });
  if (prev?.type === 'lShape') rows.push({ x: prev.b - LEG * 1.5, depth: D });
  return rows.filter(({ x, depth }) =>
    plinths.some(p => p.depth === depth && x - CLIP_W / 2 >= p.x && x + CLIP_W / 2 <= p.x + p.w),
  );
}
