// Підключає бандл lego-pdf.js (src/js/lego-pdf.js) один раз на сторінку, за першою потребою.

// currentScript відомий лише під час виконання lego.js: бандл PDF шукаємо в тій самій папці
const own = /** @type {HTMLScriptElement | null} */ (globalThis.document?.currentScript ?? null);
const SRC = own?.src ? new URL('lego-pdf.js', own.src).href : 'assets/js/lego-pdf.js';

let loading = null;

/** @returns {Promise<{ download: (definition: object, name: string) => Promise<void> }>} */
export function loadPdf(doc = document) {
  loading ??= new Promise((resolve, reject) => {
    const script = doc.createElement('script');
    script.src = SRC;
    script.onload = () => resolve(/** @type {any} */ (doc.defaultView).legoPdf);
    script.onerror = () => {
      // наступне натискання спробує ще раз
      loading = null;
      script.remove();
      reject(new Error(`Failed to load ${SRC}`));
    };
    doc.head.append(script);
  });
  return loading;
}
