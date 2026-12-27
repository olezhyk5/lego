import { t, formatNumber } from '../../i18n/index.js';
import { END_SIDES } from '../../core/drawings.js';

// SVG одного виду деталі: пласть, торці з отворами, кромка, номери отворів і розмірні підписи від нуля.
// Кольори — класами (scss/components/_drawing.scss).

const PLATE = { w: 600, h: 320, minW: 220, minH: 150 };
// Великі отвори (чашки петель) малюються в масштабі, а пласть — вища: інакше чашка накриває свої шурупи
const BIG_HOLE = 20; // мм
const TALL_H = 1000;
const SMALL_R = 1.5; // решта отворів поряд із великими
const STRIP = 30; // товщина торця на кресленні (не в масштабі)
const GAP = 12;
const LABEL_GAP = 12; // найменша відстань між розмірними підписами

export const num = v => formatNumber(v, Number.isInteger(v) ? 0 : 1);
const r1 = v => Math.round(v * 10) / 10;
const line = (x1, y1, x2, y2, cls) =>
  `<line class="${cls}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`;
const rect = (x, y, w, h, cls) => `<rect class="${cls}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/>`;
const label = (x, y, text, anchor = 'start', cls = 'drawing__text', extra = '') =>
  `<text class="${cls}" x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}"${extra}>${text}</text>`;
const radius = d => Math.min(9, Math.max(3, d * 0.45));

// Підказка отвору в SVG: ширина символу й висота рядка — під шрифт 11px (.drawing__tip-text)
const TIP = { char: 6.4, line: 15, pad: 8, off: 14 };

/**
 * Підказка біля кола отвору: праворуч угорі, а коли не вміщається — з іншого боку; у межах креслення.
 * @param {string[]} lines уже екрановані рядки
 * @param {{ x: number, y: number }} at центр отвору
 * @param {{ width: number, height: number }} view розмір креслення
 */
export function tooltipSvg(lines, at, view) {
  const w = Math.max(...lines.map(s => s.length)) * TIP.char + TIP.pad * 2;
  const h = lines.length * TIP.line + TIP.pad * 2;
  const clamp = (v, max) => Math.max(0, Math.min(v, max));
  const x = clamp(at.x + TIP.off + w <= view.width ? at.x + TIP.off : at.x - TIP.off - w, view.width - w);
  const y = clamp(at.y - TIP.off - h >= 0 ? at.y - TIP.off - h : at.y + TIP.off, view.height - h);
  const text = lines.map((s, i) =>
    label(x + TIP.pad, y + TIP.pad + i * TIP.line + 11, s, 'start', 'drawing__tip-text'),
  );
  return `<g class="drawing__tip" aria-hidden="true">${rect(x, y, w, h, 'drawing__tip-box')}${text.join('')}</g>`;
}

// Розсуває близькі позиції підписів, зберігаючи порядок
function spread(values, gap) {
  const out = [...values].sort((a, b) => a - b).map(v => ({ at: v, to: v }));
  out.forEach((e, i) => {
    if (i) e.to = Math.max(e.to, out[i - 1].to + gap);
  });
  return out;
}

const unique = values => [...new Set(values)];

// Номер біля отвору: перше з чотирьох місць, де він не накладається на інші номери й отвори
function placeNumbers(marks) {
  const taken = marks.map(m => ({ x: m.x - m.r, y: m.y - m.r, w: m.r * 2, h: m.r * 2 }));
  const free = box =>
    taken.every(o => box.x + box.w <= o.x || o.x + o.w <= box.x || box.y + box.h <= o.y || o.y + o.h <= box.y);
  return marks.map(m => {
    const w = String(m.n).length * 7;
    const spots = [0, 1, 2].flatMap(k => {
      const dx = m.r + 2 + k * 9;
      const dy = m.r + k * 9;
      return [
        { x: m.x + dx, y: m.y - dy - 9, anchor: 'start', left: 0 },
        { x: m.x - dx, y: m.y - dy - 9, anchor: 'end', left: w },
        { x: m.x + dx, y: m.y + dy, anchor: 'start', left: 0 },
        { x: m.x - dx, y: m.y + dy, anchor: 'end', left: w },
      ];
    });
    const spot = spots.find(s => free({ x: s.x - s.left, y: s.y, w, h: 10 })) ?? spots[0];
    taken.push({ x: spot.x - spot.left, y: spot.y, w, h: 10 });
    return label(spot.x, spot.y + 9, m.n, spot.anchor, 'drawing__num', ` data-hole="${m.n}"`);
  });
}

const circle = m =>
  `<circle class="drawing__hole${m.through ? ' drawing__hole--through' : ''}" data-hole="${m.n}" cx="${r1(m.x)}" cy="${r1(m.y)}" r="${r1(m.r)}"/>`;

/**
 * @param {import('../../core/drawings.js').PartDrawing} d
 * @param {number} index номер виду в d.views; торці малюються лише біля першого
 */
export function viewSvg(d, index) {
  const { panel, t: thick } = d;
  const { a, b, edges } = panel;
  const { face, mirrored } = d.views[index];
  const faceHoles = d.holes.filter(e => e.side === face);
  const big = faceHoles.some(e => e.d > BIG_HOLE);
  const scale = Math.min(PLATE.w / a, (big ? TALL_H : PLATE.h) / b);
  const w = Math.max(a * scale, PLATE.minW);
  const h = Math.max(b * scale, PLATE.minH);
  const ends = index ? [] : END_SIDES.filter(side => d.holes.some(e => e.side === side));
  // який торець з якого боку креслення
  const place = { a1: 'top', a2: 'bottom', b1: mirrored ? 'left' : 'right', b2: mirrored ? 'right' : 'left' };
  const has = where => ends.some(side => place[side] === where);
  const room = where => (has(where) ? STRIP + GAP : 0);

  const left = 56 + room('left');
  const top = 24 + room('top');
  const bottom = top + h + room('bottom');
  const width = left + w + room('right') + 40;
  const height = bottom + 62;
  const sx = x => left + ((mirrored ? a - x : x) / a) * w;
  const sy = y => top + h - (y / b) * h;

  const out = [rect(left, top, w, h, 'drawing__plate')];

  // кромковані торці
  const sides = {
    a1: [left, sy(b), left + w, sy(b)],
    a2: [left, sy(0), left + w, sy(0)],
    b1: [sx(a), top, sx(a), top + h],
    b2: [sx(0), top, sx(0), top + h],
  };
  // колір і напис — за типом кромки; напис — усередині пласті вздовж торця
  END_SIDES.filter(side => edges[side]).forEach(side => {
    const edge = edges[side];
    const [x1, y1, x2, y2] = sides[side];
    const cls = `drawing__band drawing__band--${edge}`;
    out.push(line(x1, y1, x2, y2, `drawing__edge drawing__edge--${edge}`));
    if (y1 === y2) {
      const inward = y1 === top ? 15 : -7;
      out.push(label(left + w * 0.3, y1 + inward, t(`edge.${edge}`), 'middle', cls));
    } else {
      const x = x1 + (Math.abs(x1 - left) < 0.5 ? 15 : -7);
      const y = top + h * 0.3;
      out.push(label(x, y, t(`edge.${edge}`), 'middle', cls, ` transform="rotate(-90 ${r1(x)} ${r1(y)})"`));
    }
  });

  // мінус половина обводки: зовнішній край кола — справжній розмір отвору
  const holeRadius = diameter => {
    if (!big) return radius(diameter);
    return diameter > BIG_HOLE ? (diameter / 2) * Math.min(w / a, h / b) - 0.5 : SMALL_R;
  };
  const marks = faceHoles.map(e => ({ n: e.n, through: e.through, x: sx(e.x), y: sy(e.y), r: holeRadius(e.d) }));

  // торці: смуга поряд із пластю; бік, ближчий до пласті, — пласть цього виду
  ends.forEach(side => {
    const where = place[side];
    const vertical = where === 'left' || where === 'right';
    const x = where === 'left' ? left - GAP - STRIP : where === 'right' ? left + w + GAP : left;
    const y = where === 'top' ? top - GAP - STRIP : where === 'bottom' ? top + h + GAP : top;
    out.push(rect(x, y, vertical ? STRIP : w, vertical ? h : STRIP, 'drawing__end'));
    out.push(
      label(
        vertical ? x + STRIP / 2 : x + w + 4,
        vertical ? y - 4 : y + STRIP / 2 + 4,
        side.toUpperCase(),
        vertical ? 'middle' : 'start',
      ),
    );
    d.holes
      .filter(e => e.side === side)
      .forEach(e => {
        // z — від пласті f2
        const near = ((face === 'f2' ? e.z : thick - e.z) / thick) * STRIP;
        const offset = where === 'left' || where === 'top' ? STRIP - near : near;
        marks.push({
          n: e.n,
          through: false,
          x: vertical ? x + offset : sx(e.x),
          y: vertical ? sy(e.y) : y + offset,
          r: radius(e.d),
        });
      });
  });

  // розмірні підписи: X знизу, Y ліворуч, від нуля
  const shown = d.holes.filter(e => e.side === face || ends.includes(e.side));
  const xs = unique([0, a, ...shown.filter(e => !['b1', 'b2'].includes(e.side)).map(e => e.x)]);
  const ys = unique([0, b, ...shown.filter(e => !['a1', 'a2'].includes(e.side)).map(e => e.y)]);
  spread(xs.map(sx), LABEL_GAP).forEach(({ at, to }) => {
    const v = xs.find(x => Math.abs(sx(x) - at) < 0.01);
    out.push(
      line(at, top + h, at, bottom + 4, 'drawing__guide'),
      line(at, bottom + 4, to, bottom + 14, 'drawing__lead'),
    );
    out.push(
      label(
        to,
        bottom + 18,
        num(v),
        'end',
        'drawing__text',
        ` transform="rotate(-90 ${r1(to)} ${r1(bottom + 18)})" dy="4"`,
      ),
    );
  });
  spread(ys.map(sy), LABEL_GAP).forEach(({ at, to }) => {
    const v = ys.find(y => Math.abs(sy(y) - at) < 0.01);
    const edge = left - room('left');
    out.push(line(edge - 4, at, left, at, 'drawing__guide'), line(edge - 14, to, edge - 4, at, 'drawing__lead'));
    out.push(label(edge - 17, to + 4, num(v), 'end'));
  });

  out.push(`<circle class="drawing__origin" cx="${r1(sx(0))}" cy="${r1(sy(0))}" r="3"/>`);
  out.push(...marks.map(circle), ...placeNumbers(marks));

  const title = t('details.view', { n: face === 'f1' ? 1 : 2 });
  return `<figure class="drawing__view">
    <figcaption class="drawing__caption">${title}</figcaption>
    <div class="drawing__scroll"><svg class="drawing__svg${big ? ' drawing__svg--tall' : ''}" width="${r1(width)}" height="${r1(height)}" viewBox="0 0 ${r1(width)} ${r1(height)}" role="img" aria-label="${title}">${out.join('')}</svg></div>
  </figure>`;
}
