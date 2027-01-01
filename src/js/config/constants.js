import { MATERIALS } from './materials.js';

// товщина плити корпусу, мм; задається лише в MATERIALS.chipboard.t
export const T = MATERIALS.chipboard.t;
export const GAP = 3; // зазор між фасадами шухляд, мм
// полиці (і між зонами) втоплені від переднього краю перегородок і боковин, мм
export const SHELF_SETBACK = 4;
// префікс ключів проєкту й пресета в localStorage (опція storageKey змінює його для екземпляра)
export const STORAGE_PREFIX = 'lego';
// проєкт у localStorage; старі ключі читаються (з міграцією), якщо нового ще немає
export const STORAGE_KEY = `${STORAGE_PREFIX}-project`;
export const LEGACY_STORAGE_KEYS = ['wardrobe-cfg-v1'];
// останній вибраний пресет (<тип>.<ключ>) — окремо від проєкту, у JSON не потрапляє
export const PRESET_STORAGE_KEY = `${STORAGE_PREFIX}-preset`;
// вибрана мова інтерфейсу; без префікса екземпляра, бо мова одна на сторінку
export const LOCALE_STORAGE_KEY = 'lego-locale';

// Кришка в проєкті: top: { mount, double, overhang? }. Немає поля (старі файли) → між боковинами, одинарна.
// mount — між боковинами (боковини на всю висоту) або над ними (кришка на всю ширину);
// назви — у словнику: topMount.<тип>. double — потовщена кришка з двох плит (2 × T)
export const TOP_MOUNTS = ['between', 'over'];
export const DEFAULT_TOP_MOUNT = 'between';

// Виступи кришки за корпус, мм: top.overhang: { back, front, left, right }. Лише для mount = 'over';
// немає поля → 0. Назви — у словнику: topOverhang.<бік>
export const TOP_OVERHANG_SIDES = ['back', 'front', 'left', 'right'];

// Основа корпусу: base: 'plinth' | 'legs', висота — поле plinth. Немає поля → plinth.
// В обох випадках боковини до підлоги, цокольна планка між ними; legs — ще й регульовані ніжки
// висотою plinth під дном, за планкою. plinth = 0 → без основи.
export const CARCASS_BASES = ['plinth', 'legs'];
export const DEFAULT_BASE = 'plinth';
// Втоплення цокольної планки від переднього краю боковин, мм: поле plinthSetback. Немає поля → 30
export const DEFAULT_PLINTH_SETBACK = 30;
// Цокольна планка корпусу нижча за основу на цей зазор від підлоги, мм: щоб не випирала нижче боковин
export const PLINTH_GAP = 1;

// Ролі матеріалів у 3D (look у геометрії типу): viewer/materials.js має матеріал для кожної
export const LOOKS = [
  'wood',
  'shelf',
  'back',
  'backWhite',
  'front',
  'frontWhite',
  'handle',
  'rod',
  'rodChrome',
  'rodWhite',
  'rodBlack',
  'steel',
  'worktop',
];

// Найбільша висота шафи й стелажа, мм: більше значення зменшується до неї з попередженням (core/limits.js)
export const MAX_HEIGHT = 2700;

// Найбільша довжина деталі з листа ДСП, мм: ширші шафа й стелаж — два окремі корпуси (core/common/split.js)
export const SPLIT_W = 2700;

// Найбільша ширина секції шафи й стелажа, мм (так само зменшується), і рекомендований діапазон без ризику
// прогину полиць для ДСП 18 мм при глибині 400–600 мм
export const MAX_SECTION_W = 1000;
export const SAFE_SECTION_W = { min: 400, max: 800 };
export const SECTION_WIDTH_LIMIT_PARAMS = { from: SAFE_SECTION_W.min, to: SAFE_SECTION_W.max };
