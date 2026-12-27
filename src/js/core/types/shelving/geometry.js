import { geometryBuilder } from '../../common/geometry-builder.js';
import { addCarcassGeometry, addCarcassLegs } from '../../common/carcass.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry, addDrawerBackGeometry } from '../../common/sections.js';

// Геометрія моделі без Three.js, у мм (формат і координати — Geometry у core/types.js).
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD;
  addCarcassGeometry(G, s, L.carcass);
  addSideFeetGeometry(G, s, L.carcass);
  if (L.legs.length) addCarcassLegs(G, s, L.carcass, L.legs);
  addDividersGeometry(G, L, D);
  L.secs.forEach(c => c.zones.forEach(z => addZoneGeometry(G, c, z, D)));
  addDrawerBackGeometry(G, L);
  return G.result();
}
