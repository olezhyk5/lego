// Окремий бандл для файлу PDF (pdfmake зі шрифтом Roboto, бо потрібна кирилиця). Він великий, тому lego.js
// підключає його лише тоді, коли PDF справді потрібен (ui/pdf-loader.js). Лежить поруч із lego.js.
import pdfMake from 'pdfmake/build/pdfmake';
import vfs from 'pdfmake/build/vfs_fonts';

pdfMake.addVirtualFileSystem(vfs);

/** @type {any} */ (window).legoPdf = {
  download: (definition, name) => pdfMake.createPdf(definition).download(name),
};
