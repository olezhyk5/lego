import { projectReport, projectGeometry, fileBase } from '../core/export.js';
import { projectAssembly } from '../core/assembly/index.js';
import { t } from '../i18n/index.js';
import { instructionDocument } from './templates/instruction.js';
import { loadPdf } from './pdf-loader.js';

// Кнопка «Інструкція PDF»: завантажує файл із комплектацією, інструментом і кроками збирання поточного проєкту
// (core/assembly/), малюнки кроків — з в'юера (без WebGL — лише текст).

/** @param {import('./app.js').App} app */
export function createInstruction({ store, ref, viewer, toast }, { load = loadPdf } = {}) {
  const button = /** @type {HTMLButtonElement | null} */ (ref('instruction'));
  let timer = 0;
  let destroyed = false;

  async function generate() {
    const s = store.state;
    const R = projectReport(s);
    if (R.errs.length) return toast(t('toast.fixErrors'));
    const A = projectAssembly(s, R);
    const geometry = projectGeometry(s, R.L);
    const draw = step => viewer?.snapshot({ geometry, ...step }) ?? null;
    const statics = geometry.boxes.flatMap((b, i) => (b.kind === 'panel' || b.key === 'part.handle' ? [i] : []));
    const cover = draw({ show: statics, highlight: [], rods: geometry.rods.map((_, i) => i), view: 'front' });
    const definition = instructionDocument({ R, A, cover, images: A.steps.map(draw) });
    const name = `${fileBase(s)}-${t('assembly.fileSuffix')}.pdf`;
    const pdf = await load();
    if (!destroyed) await pdf.download(definition, name);
  }

  button?.addEventListener('click', () => {
    button.disabled = true;
    toast(t('toast.preparing'));
    // дати браузеру показати повідомлення: малювання кроків займає помітний час
    timer = setTimeout(async () => {
      try {
        await generate();
      } catch (err) {
        console.error(err);
        toast(t('toast.pdfError'));
      }
      button.disabled = false;
    }, 50);
  });

  return {
    destroy() {
      destroyed = true;
      clearTimeout(timer);
    },
  };
}
