import { partsBuilder } from '../../common/parts-builder.js';
import { addSpacerParts } from '../../common/inner-drawers.js';
import { addCarcassPanels, addBackParts } from '../../common/carcass.js';
import { msg } from '../../common/msg.js';
import { addConnectorParts } from '../../common/connectors.js';
import { splitSummary } from '../../common/split.js';
import { addDoorParts } from '../../common/door-build.js';
import { isPush } from '../../common/opening.js';
import { legCount, addLegParts } from '../../common/legs.js';
import { addSideFeetParts } from '../../common/side-feet.js';
import { addZoneParts, addDividerParts, addDrawerBackParts } from '../../common/section-build.js';
import { describeSections } from '../../common/section-view.js';

// Специфікація без тексту: panels — плити {key, mat, a, b, q, edges}, items — фурнітура {key, size, q}.
// Кожна плита має рівно один бокс у geometry.js (перевіряє core/registry.test.js).
export function partsList(s, L) {
  const P = partsBuilder();
  addCarcassPanels(P, L.shell, L.carcass);
  addDividerParts(P, L, L.inD);
  L.secs.forEach(c => c.zones.forEach(z => addZoneParts(P, c, z, L.inD)));
  addSideFeetParts(P, s.W);
  if (L.legs.length) addLegParts(P, L.shell.plinth, legCount(L.legs), L.legs.length * L.carcass.plinthQ);
  addConnectorParts(P, L);
  addBackParts(P, s, L.carcass);
  addSpacerParts(P, L, L.inD);
  addDrawerBackParts(P, L); // лише без задньої стінки — core/common/back.js
  addDoorParts(P, L.doors, isPush(s));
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
      value: L.carcass.base === 'legs' ? msg('export.plinthOnLegs', { h: L.shell.plinth }) : s.plinth,
    },
    ...splitSummary(s, L),
  ];
}
