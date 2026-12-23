import { T, GAP } from '../../../config/constants.js';

// Шафа (type: 'wardrobe'). Назви типів зон — у словнику: zoneType.<тип>
export const ZONE_TYPES = ['empty', 'shelves', 'rod', 'pulloutRod', 'drawers'];

// Тип дверей шафи; немає поля → none. Назви — у словнику: doorType.<тип>.
// Розсувні втоплюють наповнення (SLIDING_RECESS), розпашні з видимими боковинами — і наповнення, і дно (HINGED_RECESS).
export const DOOR_TYPES = ['none', 'sliding', 'hinged'];

// Тип розпашних дверей: чи видно боковини й кришку; немає поля → DEFAULT_HINGED_STYLE.
// Назви — у словнику: hingedStyle.<тип>
export const HINGED_STYLES = ['visible', 'hidden'];
export const DEFAULT_HINGED_STYLE = 'hidden';

// Розсувні двері: перегородки, полиці, штанги й шухляди відступають від переднього краю корпусу, мм
export const SLIDING_RECESS = 100;

// Розпашні двері з видимими боковинами й кришкою стоять усередині них: дно й наповнення відступають
// на товщину фасаду і зазор за ним, мм
export const HINGED_RECESS = T + GAP;

// типи зон, у яких є поле «кількість»
export const COUNTABLE_ZONES = ['shelves', 'drawers'];
