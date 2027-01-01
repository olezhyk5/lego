// Ручки шухляд: settings.drawers.handle на весь проєкт і поле handle зони шухляд, що його перевизначає.
// Від дверей (settings.opening, core/common/opening.js) не залежить.

// handle — з ручками; none — без ручок і отворів; push — без ручок, напрямні push-to-open.
// Назви — у словнику: drawerHandle.<id>.
export const DRAWER_HANDLES = ['handle', 'none', 'push'];
export const DEFAULT_DRAWER_HANDLE = 'handle';
export const DRAWER_HANDLE_D = 18; // виліт ручки шухляди від фасаду в моделі, мм

/**
 * Ручки шухляд зони (чи фасаду) з урахуванням налаштувань проєкту
 * @param {any} s проєкт
 * @param {{ handle?: string }} [zone]
 */
export const drawerHandleOf = (s, zone) => zone?.handle ?? s.settings?.drawers?.handle ?? DEFAULT_DRAWER_HANDLE;

// Без ручок (none) шухляду тягнуть за верхній край фасаду: над фасадом — просвіт під пальці, а передня стінка
// корпусу нижча за верх фасаду, щоб не заважати. Push-to-open цього не потребує.
export const GRIP_GAP = 32; // від верху фасаду до фасаду чи плити над ним, мм
export const GRIP_WALL_DROP = 36; // від верху фасаду до верху передньої стінки корпусу, не менше, мм
