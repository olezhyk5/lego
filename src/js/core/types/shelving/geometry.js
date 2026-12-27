import { T } from '../../../config/constants.js';
import { geometryBuilder } from '../../common/geometry-builder.js';
import { addCarcassGeometry, plinthZ } from '../../common/carcass.js';
import { LEG, addLegGeometry, addClipGeometry } from '../../common/legs.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry, addDrawerBackGeometry } from '../../common/sections.js';

// Геометрія моделі без Three.js, у мм (формат і координати — Geometry у core/types.js).
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD;
  addCarcassGeometry(G, s, L.carcass);
  addSideFeetGeometry(G, s, L.carcass);
  if (L.legs.length) {
    const { bottomY, plinthH } = L.carcass;
    const legZ = addLegGeometry(G, L.legs, s.plinth, plinthZ(s), { x0: T, x1: s.W - T, depth: s.D });
    if (plinthH > 0)
      addClipGeometry(
        G,
        L.legs.map(x => x + LEG / 2),
        bottomY - plinthH / 2,
        plinthZ(s),
        legZ,
      );
  }
  addDividersGeometry(G, L, D);
  L.secs.forEach(c => c.zones.forEach(z => addZoneGeometry(G, c, z, D)));
  addDrawerBackGeometry(G, L);
  return G.result();
}
