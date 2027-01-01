import { createStore } from '../core/store.js';
import { localStorageAdapter, memoryStorage } from '../core/storage.js';
import { resolvePresets } from '../core/presets.js';
import { projectReport, projectGeometry, projectEdgeMarks, projectHoleMarks } from '../core/export.js';
import { getType, registerType } from '../core/registry.js';
import { applyLimits } from '../core/limits.js';
import { createViewer } from '../viewer/viewer.js';
import { getForm, registerForm } from '../ui/forms.js';
import { createScope } from '../ui/app.js';
import { shellMarkup } from '../ui/templates/shell.js';
import { createModal } from '../ui/modal.js';
import { createToast } from '../ui/toast.js';
import { createSidebar } from '../ui/sidebar.js';
import { createToolbar } from '../ui/toolbar.js';
import { initSettings } from '../ui/settings.js';
import { createReport } from '../ui/report.js';
import { createDetails } from '../ui/details.js';
import { createInstruction } from '../ui/instruction.js';
import { acceptProject, reportData, thumbnail, createEvents } from './instance-api.js';
import { t, tm, translateDom, setLocale, getLocale, LOCALES, addMessages } from '../i18n/index.js';

/**
 * @typedef {{
 *   storage?: import('../core/storage.js').StorageAdapter | false,
 *   storageKey?: string,
 *   presets?: string[],
 *   preset?: string,
 *   project?: object,
 *   locale?: string,
 *   messages?: Record<string, Record<string, any>>,
 *   types?: { type: import('../core/types.js').FurnitureType, form: import('../ui/forms.js').CreateForm }[],
 *   ui?: Partial<import('../ui/templates/shell.js').UiParts>,
 *   onLocaleChange?: (locale: string, t: (key: string, params?: object) => string) => void,
 * }} ConfiguratorOptions
 *   storage — де зберігати проєкт, пресет і мову: за замовчуванням localStorage (lego-project, lego-preset,
 *             lego-view, lego-locale); false — нічого не зберігати; або свій адаптер { get(name), set(name, value) }
 *   storageKey — префікс ключів проєкту й пресета в localStorage замість lego (<storageKey>-project,
 *             <storageKey>-preset, <storageKey>-view), щоб блоки на сайті пам'ятали кожен свій проєкт; мова лишається в lego-locale.
 *             Діє лише для сховища за замовчуванням
 *   presets — які пресети показувати й з якими типами працювати: типи ('kitchen') і/або пресети
 *             ('wardrobe.komod'); за замовчуванням — усі. Збережений проєкт чи файл іншого типу не відкривається
 *   preset  — стартовий пресет ('wardrobe.komod'), якщо збереженого проєкту немає
 *   project — стартовий проєкт (JSON формату проєкту), якщо збереженого немає; важливіший за preset
 *   locale  — мова, якщо збереженої немає (далі — мова браузера, uk)
 *   messages — власні тексти: { <мова>: { <namespace>: { <ключ>: 'текст' } } }, напр. для типів ззовні
 *   types   — типи меблів ззовні: модуль типу (контракт FurnitureType) і його форма (ui/forms.js)
 *   ui      — вимкнути частини інтерфейсу: { presets, export, files, locale } (усі true за замовчуванням)
 *   onLocaleChange(locale, t) — після старту й кожної зміни мови (напр. перекласти заголовок сторінки)
 */

const WARNING_MS = 6000; // попередження читають довше, ніж звичайне повідомлення

const UI_DEFAULTS = { presets: true, export: true, files: true, locale: true };

// Мова спільна для сторінки: після її зміни перекладаються всі живі екземпляри
const live = new Set();
const mounted = new WeakSet();
let counter = 0;

function storageOf(option, prefix) {
  if (option === false) return memoryStorage();
  if (option) return option;
  return localStorageAdapter({ prefix });
}

// Збережена мова, якщо сховище доступне
function savedLocale(storage) {
  try {
    return storage.get('locale');
  } catch {
    return null;
  }
}

function registerTypes(types = []) {
  types.forEach(({ type, form }) => {
    registerType(type);
    registerForm(type.id, form);
  });
}

/**
 * Створює конфігуратор у root: розмітка, стан, 3D, форма, звіт. Кілька екземплярів на сторінці незалежні
 * (крім мови й реєстру типів — вони спільні).
 * @param {HTMLElement} root
 * @param {ConfiguratorOptions} [options]
 */
export function createConfigurator(root, options = {}) {
  if (!root || !root.nodeType) throw new Error('createConfigurator: потрібен елемент root');
  if (mounted.has(root)) throw new Error('createConfigurator: у цьому елементі вже є конфігуратор');
  if (options.messages) addMessages(options.messages);
  registerTypes(options.types);

  const presets = resolvePresets(options.presets);
  const storage = storageOf(options.storage, options.storageKey);
  const want = [savedLocale(storage), options.locale].find(code => code && LOCALES.includes(code));
  const localeChanged = want ? setLocale(want) : false;

  const uid = `lego${++counter}`;
  root.innerHTML = shellMarkup(uid, { ...UI_DEFAULTS, ...options.ui });
  translateDom(root);
  const scope = createScope(root);
  const { ref } = scope;
  const store = createStore({ storage, presets, start: { project: options.project, preset: options.preset } });

  const viewer = createViewer(ref('view'));
  if (!viewer) ref('nogl').classList.add('is-visible');

  const modal = createModal(ref);
  const toast = createToast(ref('toast'));
  const events = createEvents();
  let destroyed = false;

  let rebuildFrame = 0;
  function scheduleRebuild() {
    if (!viewer || rebuildFrame) return;
    rebuildFrame = requestAnimationFrame(() => {
      rebuildFrame = 0;
      const s = store.state;
      const type = getType(s.type);
      const L = type.layout(s);
      const geometry = projectGeometry(s, L);
      // чекбокс «Двері» — лише коли в моделі є двері, що відчиняються
      ref('doorsToggle').hidden = !geometry.moves?.some(m => m.swing);
      viewer.rebuild(
        {
          geometry,
          annotations: type.annotations(s, L, store.ui),
          bounds: L.bounds,
          edgeMarks: store.edgeHighlight ? projectEdgeMarks(s, L, geometry) : [],
          holeMarks: store.showHoles ? projectHoleMarks(s, L, geometry) : [],
        },
        store,
      );
    });
  }

  // Форма поточного типу меблів; створюється заново, коли змінюється тип проєкту
  let form = null;
  let formType = null;
  function ensureForm() {
    if (formType === store.state.type) return false;
    formType = store.state.type;
    form = getForm(formType)({ setup: ref('formSetup'), main: ref('formMain') }, app);
    form.sync();
    return true;
  }

  // Головний цикл оновлення. full=true — перемалювати форму повністю
  // (змінилась структура), false — лише розраховані значення.
  function update(full) {
    if (destroyed) return;
    const limited = applyLimits(store.state);
    const R = projectReport(store.state);
    const fresh = ensureForm();
    // поле вводу показує зменшене значення
    if (limited.length) {
      form.sync();
      toast(limited.map(tm).join(' '), WARNING_MS);
    }
    if (fresh || full) form.render(R.L);
    else form.refresh(R.L);
    scheduleRebuild();
    report.render(R);
    details.refresh();
    sidebar.markPreset();
    store.save();
    if (events.has('change')) events.emit('change', { project: getProject(), report: reportData(R) });
  }

  const getProject = () => JSON.parse(JSON.stringify(store.state));

  // Прозорий режим: вибір користувача (чекбокс у тулбарі) або режим перегляду, якому він потрібен
  // (підсвітка кромки, отвори); коли такі режими вимкнено, лишається вибір користувача.
  // Зняття чекбокса вимикає й підсвітку кромки: її власний вимикач схований у попапі налаштувань
  let transparentOwn = store.transparent;
  function applyTransparent() {
    const on = transparentOwn || store.edgeHighlight || store.showHoles;
    store.transparent = on;
    if (viewer) viewer.setTransparent(on);
    const box = ref('transparent');
    if (box) box.checked = on;
  }
  function setTransparent(on) {
    transparentOwn = on;
    store.saveView('transparent', on);
    if (!on && store.edgeHighlight) setEdgeHighlight(false);
    applyTransparent();
  }

  // Підсвітка кромки й отвори в 3D: перебудова моделі й прозорий режим, поки діють
  function setEdgeHighlight(on) {
    if (on === store.edgeHighlight) return;
    store.edgeHighlight = on;
    applyTransparent();
    scheduleRebuild();
  }
  function setShowHoles(on) {
    if (on === store.showHoles) return;
    store.showHoles = on;
    store.saveView('showHoles', on);
    applyTransparent();
    const box = ref('holes');
    if (box) box.checked = on;
    scheduleRebuild();
  }

  function fit() {
    if (viewer && !destroyed) viewer.fit(getType(store.state.type).layout(store.state).bounds);
  }

  // Новий проєкт (пресет, файл): стан форми скидається, поля переписуються
  function loadProject(project, preset) {
    if (destroyed) return;
    store.setProject(project, preset);
    if (viewer) viewer.closeAll();
    if (!ensureForm()) form.sync();
    update(true);
    fit();
  }

  // Після зміни мови: розмітка екземпляра, пресети, форма (створюється заново з тим самим проєктом
  // і store.ui), звіт і 3D-підписи — без перезавантаження сторінки
  function relocalize() {
    translateDom(root);
    sidebar.renderPresets();
    report.syncToggle();
    toolbar.syncLocale();
    formType = null;
    update(true);
    options.onLocaleChange?.(getLocale(), t);
  }

  function changeLocale(code) {
    if (!setLocale(code)) return;
    try {
      storage.set('locale', code);
    } catch {
      // сховище недоступне — мова діє до перезавантаження
    }
    live.forEach(inst => inst.relocalize());
  }

  /** @type {import('../ui/app.js').App} */
  const app = {
    root,
    uid,
    store,
    presets,
    ...scope,
    update,
    fit,
    loadProject,
    changeLocale,
    setTransparent,
    setEdgeHighlight,
    setShowHoles,
    openModal: modal.open,
    toast,
    viewer,
  };
  const sidebar = createSidebar(app);
  const toolbar = createToolbar(app);
  initSettings(app, undefined, () => form.settingsSections?.() ?? []);
  const report = createReport(app);
  const details = createDetails(app);
  const instruction = createInstruction(app);

  // Збережений вибір чекбоксів вигляду: позначки в тулбарі й прозорий режим (решту в'юер бере під час побудови)
  const checks = { showDims: store.showDims, doors: store.showDoors, holes: store.showHoles };
  Object.entries(checks).forEach(([name, on]) => (ref(name).checked = on));
  applyTransparent();

  // Цей екземпляр змінив мову — інші перекладаються
  if (localeChanged) live.forEach(inst => inst.relocalize());
  const instance = { relocalize };
  live.add(instance);
  mounted.add(root);

  update(true);
  fit();
  options.onLocaleChange?.(getLocale(), t);

  return {
    // Поточний проєкт (копія JSON формату проєкту)
    getProject,
    // Відкрити проєкт (об'єкт або JSON-рядок), як кнопка «Відкрити»: перевірка, міграція, тип екземпляра.
    // → { ok: true } або { ok: false, errors: [{key, params}] }; при помилці поточний проєкт не змінюється
    loadProject(raw) {
      const res = acceptProject(raw, presets);
      if (!res.ok) return { ok: false, errors: res.errors };
      loadProject(res.project);
      return { ok: true };
    },
    // Звіт без тексту: специфікація, підсумки, помилки й попередження ({key, params})
    getReport: () => reportData(projectReport(store.state)),
    // PNG поточного виду з розмірами для кошика; { width } — ширина в px. Без WebGL — null
    getThumbnail: thumbOptions => thumbnail(viewer, store, thumbOptions),
    // Підписка на подію ('change'); повертає функцію відписки
    on: events.on,
    // Знімає конфігуратор зі сторінки: WebGL, таймери, обробники (разом з розміткою root)
    destroy() {
      if (destroyed) return;
      destroyed = true;
      events.clear();
      cancelAnimationFrame(rebuildFrame);
      modal.close();
      details.destroy();
      instruction.destroy();
      toast.dispose();
      if (viewer) viewer.destroy();
      live.delete(instance);
      mounted.delete(root);
      root.innerHTML = '';
      root.removeAttribute('lang');
    },
  };
}
