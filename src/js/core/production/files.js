import { MATERIALS, EDGES } from '../../config/materials.js';
import { partNumbers, panelHands } from '../drawings.js';
import { mprProgram } from './mpr.js';

// Набір MPR-файлів проєкту: по файлу на рядок специфікації (кількість — у назві й коментарі). Деталь з глухими
// отворами з обох пластей отримує другий файл — для другої сторони після перевертання.

/** @typedef {import('../types.js').Panel} Panel */
/** @typedef {import('../types.js').Hole} Hole */

const FACES = /** @type {const} */ (['f1', 'f2']);

const edgeT = key => (key ? EDGES[key].t : 0);

/**
 * @param {Panel} p
 * @param {number} number номер деталі, як на кресленнях
 * @param {boolean} right чи права трійка осей плити в моделі (core/drawings.js)
 * @returns {{ name: string, text: string }[]}
 */
export function panelPrograms(p, number, right) {
  const t = p.t ?? MATERIALS[p.mat].t;
  const holes = p.holes ?? [];
  const isFace = h => h.side === 'f1' || h.side === 'f2';
  const blind = face => holes.filter(h => h.side === face && h.depth < t);
  // зверху — пласть з більшою кількістю глухих отворів
  const [top, bottom] = [...FACES].sort((a, b) => blind(b).length - blind(a).length);
  const sides = blind(bottom).length ? [top, bottom] : [top];

  const color = p.color ? `-${p.color}` : '';
  const folder = `${p.mat}-${t}${color}`;
  const base = `${String(number).padStart(2, '0')}_${p.key.replace(/^part\./, '')}_${p.a}x${p.b}_q${p.q}`;

  return sides.map((face, i) => {
    const mirrored = face === 'f1' ? !right : right;
    // x0 — торець при X = 0 програми, xL — протилежний; y0 і yB — так само по Y
    const [x0, xL] = mirrored ? [p.edges.b1, p.edges.b2] : [p.edges.b2, p.edges.b1];
    const suffix = sides.length > 1 ? `_side${i + 1}` : '';
    return {
      name: `${folder}/${base}${suffix}.mpr`,
      text: mprProgram({
        a: p.a,
        b: p.b,
        t,
        top: face,
        mirrored,
        // наскрізні й торцеві отвори свердляться з першою стороною
        holes: holes.filter(h => (isFace(h) && h.depth < t ? h.side === face : i === 0)),
        comments: [
          `part=${p.key} number=${number} qty=${p.q} side=${i + 1}/${sides.length}`,
          `material=${p.mat}${color} thickness=${t}`,
          `edges mm: X0=${edgeT(x0)} XL=${edgeT(xL)} Y0=${edgeT(p.edges.a2)} YB=${edgeT(p.edges.a1)}`,
        ],
      }),
    };
  });
}

/**
 * @param {import('../types.js').Project} s
 * @param {ReturnType<typeof import('../export.js').projectReport>} R
 */
export function productionFiles(s, R) {
  const right = panelHands(s, R);
  const numbers = partNumbers(R.P.panels);
  // деталі не з ДСП не мають номера на кресленнях — нумеруємо далі
  let next = numbers.size;
  return R.P.panels.flatMap(p => panelPrograms(p, numbers.get(p) ?? ++next, right(p)));
}
