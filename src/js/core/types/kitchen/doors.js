// Розпашні двері модулів кухні: сторона петель і їх висоти. Двері накладні на власні боковини модуля:
// від краю модуля GAP, тож планка 0 мм дає потрібне накладання за TB = KITCHEN_CUP. Дві дверки — кожна на своїй
// боковині. Техніка (посудомийка, холодильник) і двері-книжка Г-подібного кута присадки тут не мають.

import { T } from '../../../config/constants.js';
import { hingeLevels } from '../../common/hinges.js';
import { msg } from '../../common/msg.js';

export const KITCHEN_CUP = 4;

export const isHinged = f => f.key === 'part.door';

/**
 * Записує в кожні двері модуля m поле door: { side, hinges }; модуль з одинарними дверима отримує hingeSide.
 * @param {any} m модуль у координатах стіни
 * @param {{ name: import('../../types.js').Msg, warns: any[], hinge?: 'left' | 'right' }} ctx hinge — сторона петель
 *   одинарних дверей; немає → зліва
 */
export function hangDoors(m, { name, warns, hinge = 'left' }) {
  const spans = [...m.shelves, ...(m.removableShelves ?? []), ...(m.dividers ?? [])].map(y => [y, y + T]);
  const doors = m.fronts.filter(isHinged);
  doors.forEach(f => {
    const pair = doors.filter(o => Math.abs(o.y - f.y) < 1);
    if (pair.length === 1) m.hingeSide = hinge;
    const side = pair.length === 1 ? hinge : f.x > Math.min(...pair.map(o => o.x)) ? 'right' : 'left';
    const { ys, blocked } = hingeLevels(f, spans, []);
    if (blocked) warns.push(msg('check.hingeBlocked', { name }));
    f.door = { side, hinges: ys };
  });
  return m;
}
