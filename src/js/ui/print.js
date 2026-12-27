// Друк окремих аркушів: вони кладуться в блок у body, а решту сторінки ховають стилі друку
// (scss/components/_print-sheet.scss).

const PRINTING = 'is-printing';

/** @param {Document} doc */
export function createPrinter(doc) {
  const win = /** @type {Window} */ (doc.defaultView);
  let sheet = null;

  function clean() {
    sheet?.remove();
    sheet = null;
    doc.body.classList.remove(PRINTING);
  }
  win.addEventListener('afterprint', clean);

  return {
    /** @param {string} html */
    print(html) {
      clean();
      sheet = doc.createElement('div');
      sheet.className = 'print-sheet';
      sheet.innerHTML = html;
      doc.body.append(sheet);
      doc.body.classList.add(PRINTING);
      win.print();
    },
    destroy() {
      win.removeEventListener('afterprint', clean);
      clean();
    },
  };
}
