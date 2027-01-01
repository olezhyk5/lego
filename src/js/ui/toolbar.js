import { parseProject } from '../core/store.js';
import { presetTypes } from '../core/presets.js';
import { fileBase, projectReport } from '../core/export.js';
import { productionFiles } from '../core/production/files.js';
import { zip } from '../utils/zip.js';
import { download, readText } from '../utils/file.js';
import { t, LOCALES, getLocale } from '../i18n/index.js';

// Кнопки верхньої панелі: вид, експорт, збереження/відкриття проєкту, мова.
// Кнопок, вимкнених опцією ui, у розмітці немає — їх обробники не вішаються.

// Список мов: назва кожної мови — її ж мовою (locale.<код>), тож список не перекладається
function renderLocales(select) {
  select.innerHTML = LOCALES.map(code => `<option value="${code}">${t('locale.' + code)}</option>`).join('');
  select.value = getLocale();
}

/** @param {import('./app.js').App} app */
export function createToolbar(app) {
  const { store, ref, viewer, toast } = app;
  const on = (name, event, handler) => ref(name)?.addEventListener(event, handler);

  const loc = ref('locale');
  if (loc) {
    renderLocales(loc);
    loc.addEventListener('change', () => app.changeLocale(loc.value));
  }

  // Меню відкриває й закриває сам браузер (popovertarget); тут — місце під кнопкою і закриття після вибору
  const menu = ref('menu');
  on('menu', 'toggle', e => {
    if (e.newState !== 'open') return;
    const button = ref('menuToggle').getBoundingClientRect();
    menu.style.top = `${button.bottom + window.scrollY + 4}px`;
    menu.style.left = `${Math.max(8, button.right - menu.offsetWidth) + window.scrollX}px`;
  });
  const closeMenu = () => menu?.hidePopover?.();
  on('menu', 'change', closeMenu);
  on('menu', 'click', e => {
    if (e.target.closest('button')) closeMenu();
  });

  on('showDims', 'change', e => {
    store.showDims = e.target.checked;
    store.saveView('showDims', store.showDims);
    if (viewer) viewer.setDimsVisible(store.showDims);
  });
  on('doors', 'change', e => {
    store.showDoors = e.target.checked;
    store.saveView('showDoors', store.showDoors);
    if (viewer) viewer.setDoorsVisible(store.showDoors);
  });
  on('transparent', 'change', e => app.setTransparent(e.target.checked));
  on('holes', 'change', e => app.setShowHoles(e.target.checked));
  on('resetView', 'click', app.fit);

  on('png', 'click', () => {
    if (!viewer) return;
    viewer.toBlob(b => download(b, `${fileBase(store.state)}.png`));
  });

  on('production', 'click', () => {
    const R = projectReport(store.state);
    if (R.errs.length) return toast(t('toast.fixErrors'));
    download(zip(productionFiles(store.state, R)), `${fileBase(store.state)}-mpr.zip`, 'application/zip');
  });

  on('saveJson', 'click', () => {
    download(JSON.stringify(store.state, null, 2), `${fileBase(store.state)}.json`, 'application/json');
  });
  on('loadJson', 'click', () => ref('fileIn').click());
  on('fileIn', 'change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = '';
    let raw;
    try {
      raw = JSON.parse(await readText(f));
    } catch {
      toast(t('toast.badFile'));
      return;
    }
    const res = parseProject(raw);
    if (!res.ok) {
      console.warn(`${f.name}: проєкт не пройшов перевірку`, res.errors);
      const [error] = res.errors;
      const more = res.errors.length - 1;
      return toast(more ? t('toast.badFileMore', { error, more }) : t('toast.badFileDetails', { error }));
    }
    // екземпляр обмежено іншими типами меблів (опція presets)
    const { type } = res.project;
    if (!presetTypes(app.presets).includes(type))
      return toast(
        t('toast.badFileDetails', { error: { key: 'file.typeNotAllowed', params: { type: { key: `type.${type}` } } } }),
      );
    app.loadProject(res.project);
    toast(t('toast.opened'));
  });

  return {
    // Після зміни мови (в цьому чи іншому екземплярі): вибране значення списку
    syncLocale() {
      if (loc) loc.value = getLocale();
    },
  };
}
