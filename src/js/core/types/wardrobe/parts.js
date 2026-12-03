import { GAP } from '../../../config/constants.js';
import { round } from '../../../utils/helpers.js';
import { partsBuilder } from '../../common/parts-builder.js';
import { addCarcassPanels, addBackPanel } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { drawerBox, addDrawerParts } from '../../common/drawers.js';
import { legCount } from '../../common/legs.js';
import { addSideFeetParts } from '../../common/side-feet.js';
import { pulloutRodLength } from './pullout-rod.js';
import { BACK_SCREW_STEP } from './constants.js';

// Специфікація без тексту (перекладає ui/ або core/export.js):
//   panels — плити {key, mat, a, b, q}, розміри в мм, mat — ключ з MATERIALS;
//   items  — фурнітура/блоки {key, size: {key, params}, q}.
// Кожна плита має рівно один бокс у geometry.js (перевіряє core/registry.test.js).
export function partsList(s, L) {
  const P = partsBuilder();
  addCarcassPanels(P, s, L.carcass);
  P.panel('part.divider', L.secH, L.inD, L.secs.length - 1);
  if (L.topZone) P.panel('part.topZoneShelf', L.topZone.w, L.inD, 1);
  L.secs.forEach(c =>
    c.zones.forEach(z => {
      if (z.shelfBelow) P.panel('part.zoneShelf', c.w, L.inD, 1);
      if (z.type === 'shelves') P.panel('part.shelf', c.w, L.inD - 20, z.cnt);
      if (z.type === 'rod') P.item('part.rod', msg('itemSize.rod', { w: round(c.w) }), 1);
      if (z.type === 'pulloutRod')
        P.item('part.pulloutRod', msg('itemSize.pulloutRod', { l: pulloutRodLength(L.inD) }), 1);
      if (z.type === 'drawers') {
        const fw = c.w - 2 * GAP,
          fh = z.front;
        P.panel('part.drawerFront', fw, fh, z.cnt);
        addDrawerParts(P, drawerBox(c.w, fh, L.inD), z.cnt);
        P.item('part.handle', msg('itemSize.handle'), z.cnt); // по одній на фасад
      }
    }),
  );
  addSideFeetParts(P, s.W);
  if (L.legs.length) P.item('part.leg', msg('itemSize.leg', { h: round(s.plinth) }), legCount(L.legs));
  addBackPanel(P, s, L.carcass);
  P.item('part.backScrew', msg('itemSize.backScrew'), backScrewCount(s));
  return P.result();
}

// Шурупи задньої стінки: периметр 2 × (W + H) / BACK_SCREW_STEP, вгору до цілого
export const backScrewCount = s => Math.ceil((2 * (s.W + s.H)) / BACK_SCREW_STEP);

function zoneMsg(z) {
  const h = round(z.h);
  switch (z.type) {
    case 'empty':
      return msg('describe.empty', { h });
    case 'shelves':
      return msg('describe.shelves', { cnt: z.cnt, h });
    case 'rod':
      return msg('describe.rod', { h });
    case 'pulloutRod':
      return msg('describe.pulloutRod', { h });
    case 'drawers':
      return msg('describe.drawers', { cnt: z.cnt, front: round(z.front), h });
  }
  return null;
}

// Опис спільної верхньої зони (якщо є) і секцій: [{key, params, children: [{key, params}]}]
export function describe(s, L) {
  const sections = L.secs.map(c => ({
    key: 'describe.section',
    params: { n: c.i + 1, w: round(c.w) },
    children: c.zones.map(zoneMsg).filter(Boolean),
  }));
  if (!L.topZone) return sections;
  return [msg('describe.topZone', { w: round(L.topZone.w), h: round(L.topZone.h) }), ...sections];
}

// Кришка одним повідомленням: «Над боковинами», «…, потовщена (2 плити)», + виступи, якщо є
function topMsg(c) {
  const mount = msg(`topMount.${c.mount}`);
  const top = c.double ? msg('export.topDouble', { mount }) : mount;
  return Object.values(c.overhang).some(v => v > 0) ? msg('export.topOverhang', { top, ...c.overhang }) : top;
}

// Шапка CSV: [{label, value}]
export function summary(s, L) {
  return [
    { label: msg('export.overall'), value: `${s.W} × ${s.H} × ${s.D}` },
    {
      label: msg('export.plinth'),
      value: L.carcass.base === 'legs' ? msg('export.plinthOnLegs', { h: s.plinth }) : s.plinth,
    },
    { label: msg('export.top'), value: topMsg(L.carcass) },
  ];
}
