import { geometryBuilder } from '../../common/geometry-builder.js';
import { addCarcassGeometry, plinthZ } from '../../common/carcass.js';
import { addLegGeometry } from '../../common/legs.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry, addDrawerBackGeometry } from '../../common/sections.js';

// Геометрія моделі без Three.js, у мм (формат і координати — Geometry у core/types.js).
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD;
  addCarcassGeometry(G, s, L.carcass);
  addSideFeetGeometry(G, s.W, s.D);
  if (L.legs.length) addLegGeometry(G, L.legs, s.plinth, plinthZ(s));
  addDividersGeometry(G, L, D);
  L.secs.forEach(c => c.zones.forEach(z => addZoneGeometry(G, c, z, D)));
  addDrawerBackGeometry(G, L);
  return G.result();
}
