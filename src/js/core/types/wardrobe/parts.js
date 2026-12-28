import { SHELF_SETBACK } from '../../../config/constants.js';
import { round } from '../../../utils/helpers.js';
import { partsBuilder } from '../../common/parts-builder.js';
import { addSpacerParts } from '../../common/inner-drawers.js';
import { addCarcassPanels, addBackParts } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { addDoorParts } from '../../common/doors.js';
import { isPush } from '../../common/opening.js';
import { legCount, addLegParts } from '../../common/legs.js';
import { addSideFeetParts } from '../../common/side-feet.js';
import {
  addZoneParts,
  addDrawerBackParts,
  zoneMsg as sectionZoneMsg,
  describeSections,
} from '../../common/sections.js';
import { pulloutRodLength } from './pullout-rod.js';
import { addRodParts, DEFAULT_ROD_COLOR } from './rod.js';

// Специфікація без тексту (перекладає ui/ або core/export.js):
//   panels — плити {key, mat, a, b, q}, розміри в мм, mat — ключ з MATERIALS;
//   items  — фурнітура/блоки {key, size: {key, params}, q}.
// Кожна плита має рівно один бокс у geometry.js (перевіряє core/registry.test.js).
export function partsList(s, L) {
  const P = partsBuilder();
  addCarcassPanels(P, L.shell, L.carcass);
  P.panel('part.divider', L.secH, L.inD, L.secs.length - 1);
  if (L.topZone) P.panel('part.topZoneShelf', L.topZone.w, L.inD - SHELF_SETBACK, 1);
  L.secs.forEach(c =>
    c.zones.forEach(z => {
      addZoneParts(P, c, z, L.inD);
      if (z.type === 'rod') addRodParts(P, c.w, z.rodColor);
      if (z.type === 'pulloutRod') {
        const size = msg('itemSize.pulloutRod', { l: pulloutRodLength(L.inD) });
        P.item('part.pulloutRod', size, 1, z.rodColor ?? DEFAULT_ROD_COLOR);
      }
    }),
  );
  addSideFeetParts(P, s.W);
  if (L.legs.length) addLegParts(P, s.plinth, legCount(L.legs), L.legs.length * L.carcass.plinthQ);
  addBackParts(P, s, L.carcass);
  addSpacerParts(P, L, L.inD);
  addDrawerBackParts(P, L); // лише без задньої стінки — core/common/back.js
  addDoorParts(P, L.doors, isPush(s));
  return P.result();
}

// Опис зони: спільні види — sections.js, штанги — тут
function zoneMsg(z) {
  if (z.type === 'rod') return msg('describe.rod', { h: round(z.h) });
  if (z.type === 'pulloutRod') return msg('describe.pulloutRod', { h: round(z.h) });
  return sectionZoneMsg(z);
}

// Опис спільної верхньої зони (якщо є) і секцій: [{key, params, children: [{key, params}]}]
export function describe(s, L) {
  const sections = describeSections(L, zoneMsg);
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
