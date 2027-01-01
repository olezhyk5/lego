// Спільні типи (JSDoc, перевіряє `npm run typecheck`). Лише @typedef, без коду.
// Використання: /** @param {import('./types.js').Project} s */

/**
 * Повідомлення без тексту: перекладає ui/ (tm) або експорт. Параметр може бути вкладеним Msg.
 * @typedef {{ key: string, params?: Record<string, any> }} Msg
 */

/**
 * Проєкт у поточному форматі. Поля, крім version і type, визначає тип меблів.
 * @typedef {{ version: number, type: string, [field: string]: any }} Project
 */

/**
 * Кромка торців плити: ключ з EDGES або null. a1, a2 — торці довжиною a; b1, b2 — довжиною b.
 * @typedef {{ a1: string | null, a2: string | null, b1: string | null, b2: string | null }} Edges
 */

/**
 * Плита специфікації: розміри в мм (цілі, готові — з кромкою), mat — ключ з MATERIALS.
 * t — товщина, лише якщо відрізняється від типової MATERIALS[mat].t. edges — кромка торців.
 * color — колір плити, якщо він не колір матеріалу (зараз лише задня стінка, BACK_COLORS у core/common/back.js).
 * holes — отвори присадки (немає поля — без отворів).
 * @typedef {{ key: string, mat: string, a: number, b: number, q: number, t?: number, edges: Edges, color?: string,
 *   holes?: Hole[] }} Panel
 */

/**
 * Де свердлять отвір: f1 / f2 — пласть на більшому / меншому кінці осі товщини плити в моделі
 * (у фасаду f1 — лицьова, f2 — внутрішня); a1, a2, b1, b2 — торці, як у Edges.
 * @typedef {'f1' | 'f2' | 'a1' | 'a2' | 'b1' | 'b2'} HoleSide
 */

/**
 * Отвір присадки в системі плити a × b, мм: x — уздовж a від торця b2 (0) до b1 (a), y — уздовж b від a2 (0) до a1 (b),
 * як лежать торці в моделі (core/common/edge-marks.js). У пласті (f1, f2) — центр отвору; у торці — точка на торці
 * (b1: x = a, b2: x = 0, a1: y = b, a2: y = 0), z — від пласті f2 до осі отвору. d — діаметр, depth — глибина від поверхні;
 * наскрізний отвір у пласті — depth = товщина плити.
 * use — під що отвір (ключ i18n `hole.<use>`), див. HoleUse.
 * Це не GeometryBox.holes (вирізи для вигляду): ці отвори — для виробництва.
 * @typedef {'cam' | 'bolt' | 'boltScrew' | 'dowel' | 'confirmat' | 'confirmatThread' | 'shelfSupport' | 'rodHolder' | 'runner' |
 *   'runnerLock' | 'runnerHook' | 'frontScrew' | 'frontScrewPilot' | 'leg' | 'plinthClip' | 'sideFoot' |
 *   'hingeCup' | 'hingeScrew' | 'hingePlate' | 'handle' |
 *   'connector'} HoleUse
 * @typedef {{ side: HoleSide, x: number, y: number, z?: number, d: number, depth: number, use?: HoleUse }} Hole
 */

/**
 * Фурнітура / блок специфікації.
 * @typedef {{ key: string, size: Msg, q: number, color?: string, model?: string }} Item
 */

/** @typedef {{ panels: Panel[], items: Item[] }} PartsList */

/**
 * Бокс геометрії (мм). (x, y, z) — мінімальний кут; x — від лівої площини, y — від підлоги,
 * z — від задньої площини до фасаду. key — ключ деталі (part.*), той самий, що в специфікації.
 * kind: panel — плита (є в специфікації рівно один раз), hardware — фурнітура.
 * stack — склеєні однакові плити (потовщена кришка): бокс товщиною stack × t відповідає stack деталям специфікації.
 * look — роль матеріалу в 3D (див. LOOKS).
 * holes — наскрізні прямокутні вирізи в площині xz, у координатах моделі (лише вигляд: на специфікацію не впливають).
 * notch — прямокутний виріз із кута плити в площині xz, у координатах моделі (у специфікації — розмір заготовки).
 * move — індекс рухомої групи в Geometry.moves (шухляда, двері), немає поля — бокс нерухомий.
 * outer — зовнішня ліва чи права боковина виробу (налаштування sides, core/common/joints.js), немає поля — не вона.
 * doweled — торці плити кріпляться в боковини лише на шканти (цокольна планка без ніжок, core/common/joints.js).
 * turn — бокс з координат стіни, поверненої на turn × 90° (кухня), немає поля — 0; потрібен, щоб знайти торці плити (core/common/edge-marks.js).
 * @typedef {{ key: string, kind: 'panel' | 'hardware', mat?: string, look: string,
 *   x: number, y: number, z: number, w: number, h: number, d: number,
 *   holes?: { x: number, z: number, w: number, d: number }[],
 *   notch?: { x: number, z: number, w: number, d: number }, stack?: number, move?: number, turn?: number,
 *   outer?: 'left' | 'right', doweled?: boolean }} GeometryBox
 */

/**
 * Циліндр уздовж осі axis (немає поля → x) від точки (x, y, z) на len у додатний бік; r — радіус.
 * ry — овальний переріз: другий радіус (немає поля → круглий): для осей x і z — по вертикалі (y), а r — по горизонталі;
 * для осі y — уздовж z, а r — уздовж x.
 * @typedef {{ key: string, look: string, x: number, y: number, z: number, len: number, r: number,
 *   ry?: number, axis?: 'x' | 'y' | 'z', move?: number }} GeometryRod
 */

/**
 * Рухома група, що відчиняється (двері): swing — вертикальна вісь петель (x, z) у координатах моделі й повний кут
 * повороту в градусах (додатний — проти годинникової стрілки, якщо дивитися зверху).
 * Рухома група, що висувається (шухляда, висувна штанга): dir — одиничний вектор висування в координатах моделі, travel — повний хід, мм.
 * follow — індекс провідної групи: ця висувається на ту саму частку свого ходу разом з нею
 * (середня частина напрямної шухляди), вказівником окремо не тягнеться.
 * Лише для вигляду в 3D: на специфікацію не впливає.
 * @typedef {{ dir: Vec3, travel: number, follow?: number, swing?: undefined }
 *   | { swing: { x: number, z: number, angle: number }, dir?: undefined, travel?: undefined, follow?: undefined }} GeometryMove
 */

/**
 * Отвір у пласті чи торці плити під фурнітуру (мм): (x, y, z) — точка на поверхні плити, свердлять уздовж axis у бік dir;
 * d — діаметр, depth — глибина. Плиту за точкою знаходить core/common/face-bores.js, далі отвір — у Panel.holes і в 3D.
 * @typedef {{ x: number, y: number, z: number, axis: 'x' | 'y' | 'z', dir: 1 | -1, d: number, depth: number,
 *   use?: HoleUse }} GeometryBore
 */

/** @typedef {{ boxes: GeometryBox[], rods: GeometryRod[], moves?: GeometryMove[], bores?: GeometryBore[] }} Geometry */

/** @typedef {{ W: number, H: number, D: number }} Bounds */

/**
 * Розрахунок типу: структура довільна, але обов'язково — помилки, попередження й габарити моделі.
 * @typedef {{ errs: Msg[], warns: Msg[], bounds: Bounds, [field: string]: any }} Layout
 */

/** @typedef {[number, number, number]} Vec3 */

/**
 * Підписи в 3D (мм сцени): розмірні лінії, плашки, підсвітка вибраної групи.
 * Рядок підпису — готовий рядок без тексту (числа) або Msg.
 * @typedef {{
 *   dims: { from: Vec3, to: Vec3, text: string, tick: Vec3, size: number }[],
 *   labels: { lines: (string | Msg)[], pos: Vec3, size: number, style: string }[],
 *   highlight: { x: number, y: number, z: number, w: number, h: number, d: number } | null,
 * }} Annotations
 */

/**
 * Рядок шапки звіту/CSV. value — Msg, число або рядок без тексту.
 * @typedef {{ label: Msg, value: Msg | number | string }} SummaryRow
 */

/** @typedef {Msg & { children?: Msg[] }} DescribeRow */

/**
 * Тип меблів (core/types/<тип>/index.js). Усі функції чисті: без DOM і Three.js, повертають ключі й числа.
 * @typedef {{
 *   id: string,
 *   presets: Record<string, { data: Record<string, any> }>,
 *   defaultPreset: string,
 *   validate: (project: Project) => import('./validate.js').ValidationResult,
 *   layout: (project: Project) => Layout,
 *   parts: (project: Project, L: Layout) => PartsList,
 *   summary: (project: Project, L: Layout) => SummaryRow[],
 *   describe: (project: Project, L: Layout) => DescribeRow[],
 *   describeTitle: { report: string, export: string },
 *   geometry: (project: Project, L: Layout) => Geometry,
 *   annotations: (project: Project, L: Layout, ui: { sel: number }) => Annotations,
 *   fileBase: (project: Project) => string,
 *   limits?: Record<string, { max: number, key: string, params?: Record<string, number> }>,
 * }} FurnitureType
 */

export {};
