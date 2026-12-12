import { round } from '../../../utils/helpers.js';
import { partsBuilder } from '../../common/parts-builder.js';
import { addCarcassPanels, addBackParts } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { legCount } from '../../common/legs.js';
import { addSideFeetParts } from '../../common/side-feet.js';
import { addZoneParts, describeSections } from '../../common/sections.js';

// Специфікація без тексту: panels — плити {key, mat, a, b, q, edges}, items — фурнітура {key, size, q}.
// Кожна плита має рівно один бокс у geometry.js (перевіряє core/registry.test.js).
export function partsList(s, L) {
  const P = partsBuilder();
  addCarcassPanels(P, s, L.carcass);
  P.panel('part.divider', L.secH, L.inD, L.secs.length - 1);
  L.secs.forEach(c => c.zones.forEach(z => addZoneParts(P, c, z, L.inD)));
  addSideFeetParts(P, s.W);
  if (L.legs.length) P.item('part.leg', msg('itemSize.leg', { h: round(s.plinth) }), legCount(L.legs));
  if (L.back) addBackParts(P, s, L.carcass);
  return P.result();
}

// Опис секцій: [{key, params, children: [{key, params}]}]
export const describe = (s, L) => describeSections(L);

// Шапка звіту: [{label, value}]
export function summary(s, L) {
  return [
    { label: msg('export.overall'), value: `${s.W} × ${s.H} × ${s.D}` },
    {
      label: msg('export.plinth'),
      value: L.carcass.base === 'legs' ? msg('export.plinthOnLegs', { h: s.plinth }) : s.plinth,
    },
    { label: msg('export.back'), value: msg(L.back ? 'export.backHardboard' : 'export.backNone') },
  ];
}
