// Окремі корпуси (шафа — один, кухня — по одному на модуль) і порядок збирання кожного. Про типи меблів не знає:
// корпус — це плити, з'єднані стиками (core/common/joints.js).

// стикова боковина стоїть на дні під кришкою — збирається як перегородка
const DIVIDERS = ['part.divider', 'part.joinSide'];
const VERTICALS = ['part.side', ...DIVIDERS];
// Деталі без стиків, що кріпляться до свого корпусу
const ATTACHED = ['part.back', 'part.drawerZoneBack', 'part.rail'];
const TOUCH = 1;

const overlap = (a, b) =>
  [
    ['x', 'w'],
    ['y', 'h'],
    ['z', 'd'],
  ].reduce((v, [k, s]) => v * Math.max(0, Math.min(a[k] + a[s], b[k] + b[s]) - Math.max(a[k], b[k]) + TOUCH), 1);

/**
 * @param {import('../types.js').GeometryBox[]} boxes
 * @param {import('./frames.js').AssemblyJoint[]} joints
 * @returns {number[][]} індекси боксів кожного корпусу, зліва направо
 */
export function carcassUnits(boxes, joints) {
  const parent = new Map();
  const find = i => {
    if (!parent.has(i)) parent.set(i, i);
    const p = parent.get(i);
    if (p === i) return i;
    const root = find(p);
    parent.set(i, root);
    return root;
  };
  joints.forEach(({ J, B }) => parent.set(find(J), find(B)));
  const groups = new Map();
  [...parent.keys()].forEach(i => groups.set(find(i), [...(groups.get(find(i)) ?? []), i]));
  const units = [...groups.values()];
  const joined = [...units.flat()];
  boxes.forEach((b, i) => {
    if (b.kind !== 'panel' || b.move !== undefined || !ATTACHED.includes(b.key) || joined.includes(i)) return;
    const score = u => u.reduce((sum, k) => sum + overlap(boxes[k], b), 0);
    const best = units.map(u => ({ u, v: score(u) })).sort((m, n) => n.v - m.v)[0];
    if (best?.v > 0) best.u.push(i);
  });
  const x = u => Math.min(...u.map(i => boxes[i].x));
  const y = u => Math.min(...u.map(i => boxes[i].y));
  return units.sort((a, b) => y(a) - y(b) || x(a) - x(b));
}

/**
 * Порядок збирання корпусу: перегородки з полицями між ними → суцільні горизонталі → боковини по черзі (з полицями,
 * що між боковиною й перегородкою) → кришка над боковинами. Усе, що між двома вертикалями, ставиться до того,
 * як закрито другу.
 * @param {import('../types.js').GeometryBox[]} boxes
 * @param {import('./frames.js').AssemblyJoint[]} joints
 * @param {number[]} unit
 * @returns {{ id: string, add: number[] }[]} кроки з боксами, що додаються (без задньої стінки)
 */
export function carcassOrder(boxes, joints, unit) {
  const own = unit.filter(i => !['part.back', 'part.drawerZoneBack'].includes(boxes[i].key));
  const key = i => boxes[i].key;
  const at = (a, b) => boxes[a].x - boxes[b].x || boxes[a].z - boxes[b].z || boxes[a].y - boxes[b].y;
  const sides = own.filter(i => key(i) === 'part.side').sort(at);
  const dividers = own.filter(i => DIVIDERS.includes(key(i))).sort(at);
  const flat = own.filter(i => !VERTICALS.includes(key(i))).sort(at);
  const partners = i => joints.flatMap(j => (j.J === i ? [j.B] : []));
  const enters = i => joints.flatMap(j => (j.B === i ? [j.J] : []));
  // кришка «над боковинами»: боковини впираються в неї торцем
  const lid = flat.filter(i => enters(i).some(k => key(k) === 'part.side'));
  const inner = flat.filter(i => partners(i).length && partners(i).every(k => dividers.includes(k)));
  const spanning = flat.filter(i => !lid.includes(i) && enters(i).some(k => dividers.includes(k)));
  const rest = flat.filter(i => !lid.includes(i) && !inner.includes(i) && !spanning.includes(i));
  const touches = (a, b) => joints.some(j => (j.J === a && j.B === b) || (j.J === b && j.B === a));

  const steps = [];
  const add = (id, list) => list.length && steps.push({ id, add: list });
  if (inner.length) {
    add('inner', [...dividers, ...inner]);
    add('spanning', spanning);
  } else add('dividers', [...dividers, ...spanning]);
  const [first, ...others] = sides;
  // деталі без стику з боковинами й перегородками (царги) — разом із першою боковиною
  const loose = rest.filter(i => !sides.some(s => touches(i, s)) && !dividers.some(d => touches(i, d)));
  const withFirst = rest.filter(i => loose.includes(i) || touches(i, first) || !others.some(s => touches(i, s)));
  if (first !== undefined) add(dividers.length ? 'firstSide' : 'firstSideSolo', [first, ...withFirst]);
  else add('dividers', withFirst);
  others.forEach(s => add('secondSide', [s, ...rest.filter(i => !withFirst.includes(i) && touches(i, s))]));
  add('lid', lid);
  const placed = steps.flatMap(s => s.add);
  add(
    'rest',
    own.filter(i => !placed.includes(i)),
  );
  return steps;
}
