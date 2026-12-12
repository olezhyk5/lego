import { geometryBuilder } from '../../common/geometry-builder.js';
import { addCarcassGeometry, plinthZ } from '../../common/carcass.js';
import { addLegGeometry } from '../../common/legs.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry } from '../../common/sections.js';

// Геометрія моделі без Three.js, у мм (формат і координати — Geometry у core/types.js).
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD;
  addCarcassGeometry(G, s, L.carcass, { back: L.back });
  addSideFeetGeometry(G, s.W, s.D);
  if (L.legs.length) addLegGeometry(G, L.legs, s.plinth, plinthZ(s));
  addDividersGeometry(G, L, D);
  L.secs.forEach(c => c.zones.forEach(z => addZoneGeometry(G, c, z, D)));
  return G.result();
}
