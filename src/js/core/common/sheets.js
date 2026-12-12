import { MATERIALS } from '../../config/materials.js';

// Підсумок по матеріалах: [{mat, color?, area, sheet: {a, b}, sheets}] — окремий рядок на кожен колір плит
// матеріалу (color, core/common/back.js; без кольору — першим).
// area — сумарна площа деталей, м² (до сотих); sheets — скільки листів покриває цю площу.
// Це нижня межа: розкрій (обрізки, напрям різу, деталі, що не влазять у лист) не враховано.
/** @param {import('../types.js').Panel[]} panels */
export function sheetTotals(panels) {
  return Object.entries(MATERIALS)
    .flatMap(([mat, { sheet }]) => {
      const own = panels.filter(p => p.mat === mat);
      const colors = [...new Set(own.map(p => p.color))].sort((a, b) =>
        a === undefined ? -1 : b === undefined ? 1 : 0,
      );
      return colors.map(color => {
        const mm2 = own.filter(p => p.color === color).reduce((sum, p) => sum + p.a * p.b * p.q, 0);
        return {
          mat,
          ...(color === undefined ? {} : { color }),
          area: Math.round(mm2 / 1e4) / 100,
          sheet: { ...sheet },
          sheets: Math.ceil(mm2 / (sheet.a * sheet.b)),
        };
      });
    })
    .filter(r => r.sheets > 0);
}
