// Кріплення в таблиці елементів: після решти фурнітури, поряд і в порядку FASTENERS — щоб не губилися між іншими рядками.
// Нове кріплення (шуруп, конфірмат…) — рядок у FASTENERS.
export const FASTENERS = [
  'part.minifix',
  'part.confirmat',
  'part.dowel',
  'part.connector',
  'part.backScrew',
  'part.rodScrew',
  'part.legScrew',
  'part.clipScrew',
  'part.runnerScrew',
  'part.drawerConfirmat',
  'part.drawerBottomScrew',
  'part.drawerFrontScrew',
  'part.hingeScrew',
  'part.handleScrew',
];

/**
 * Фурнітура без змін порядку, а кріплення з FASTENERS — у кінці, одне за одним
 * @template {{ key: string }} I
 * @param {I[]} items
 * @returns {I[]}
 */
export function fastenersLast(items) {
  const rank = i => FASTENERS.indexOf(i.key);
  return [...items.filter(i => rank(i) < 0), ...items.filter(i => rank(i) >= 0).sort((a, b) => rank(a) - rank(b))];
}
