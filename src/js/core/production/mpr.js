// Програма присадки однієї деталі у форматі MPR (HOMAG / woodWOP). Чиста функція: повертає рядок.
// Формат не звірений зі зразками виробництва (TODO.md).
//
// Заготовка: L = a (вісь X), B = b (вісь Y), D = товщина, свердління пластей — зверху. Отвори плити
// (core/types.js, Hole) — у її системі; mirrored — вісь x плити йде в програмі справа наліво.

/** @typedef {import('../types.js').Panel} Panel */
/** @typedef {import('../types.js').Hole} Hole */

const num = v => String(Math.round(v * 1000) / 1000);
const block = (head, fields) => [head, ...Object.entries(fields).map(([k, v]) => `${k}="${v}"`), ''];

/**
 * @param {{
 *   a: number, b: number, t: number,
 *   top: 'f1' | 'f2', mirrored: boolean,
 *   holes: Hole[],
 *   comments: string[],
 * }} part top — пласть, що лежить зверху; holes — отвори цієї програми; comments — лише ASCII
 */
export function mprProgram({ a, b, t, top, mirrored, holes, comments }) {
  const px = x => (mirrored ? a - x : x);
  const drill = h => {
    const x = px(h.x);
    if (h.side === 'f1' || h.side === 'f2') {
      const through = h.depth >= t;
      return block('<102 \\BohrVert\\', {
        XA: num(x),
        YA: num(h.y),
        BM: through ? 'LSL' : 'LS',
        TI: num(h.depth),
        DU: num(h.d),
        AN: 1,
        MI: 0,
      });
    }
    // торцевий отвір: напрямок свердління — від торця всередину деталі
    const dir = h.side === 'a2' ? 'YP' : h.side === 'a1' ? 'YM' : x === 0 ? 'XP' : 'XM';
    const z = h.z ?? t / 2; // від пласті f2
    return block('<103 \\BohrHoriz\\', {
      XA: num(x),
      YA: num(h.y),
      ZA: num(top === 'f1' ? z : t - z),
      DU: num(h.d),
      TI: num(h.depth),
      BM: dir,
      AN: 1,
      MI: 0,
    });
  };
  return [
    '[H',
    'VERSION="4.0 Alpha"',
    'OP="1"',
    ']',
    '[001',
    `L="${num(a)}"`,
    `B="${num(b)}"`,
    `D="${num(t)}"`,
    ']',
    ...block('<100 \\WerkStck\\', { LA: 'L', BR: 'B', DI: 'D', FNX: 0, FNY: 0, AX: 0, AY: 0 }),
    ...comments.flatMap(text => block('<101 \\Kommentar\\', { KM: text })),
    ...holes.flatMap(drill),
    '!',
    '',
  ].join('\r\n');
}
