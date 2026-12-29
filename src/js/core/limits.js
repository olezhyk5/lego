import { getType } from './registry.js';
import { msg } from './common/msg.js';

/** @typedef {import('./types.js').Project} Project */

/**
 * Зменшує поля проєкту, більші за межі його типу (FurnitureType.limits), до цих меж. Ключ межі — поле
 * проєкту ('H') або поле кожного елемента списку ('sections.width'); 'auto' не чіпається. Змінює сам проєкт,
 * а не формат: файл із більшим значенням, як і раніше, відкривається.
 * @param {Project} s
 * @returns {import('./types.js').Msg[]} попередження про зменшені поля, одне на межу
 */
export function applyLimits(s) {
  const out = [];
  for (const [path, { max, key, params }] of Object.entries(getType(s.type).limits ?? {})) {
    const [head, sub] = path.split('.');
    const targets = sub ? (s[head] ?? []) : [s];
    const field = sub ?? head;
    const over = targets.filter(o => o[field] > max);
    over.forEach(o => (o[field] = max));
    if (over.length) out.push(msg(key, { max, ...params }));
  }
  return out;
}
