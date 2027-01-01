import { geometryBuilder } from '../../common/geometry-builder.js';
import { addSpacerGeometry } from '../../common/inner-drawers.js';
import { addCarcassGeometry, addCarcassLegs } from '../../common/carcass.js';
import { addDoorGeometry } from '../../common/door-build.js';
import { isPush } from '../../common/opening.js';
import { addConnectorGeometry } from '../../common/connectors.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry, addDrawerBackGeometry } from '../../common/section-build.js';

// Геометрія моделі без Three.js, у мм (формат і координати — Geometry у core/types.js).
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD;
  addCarcassGeometry(G, L.shell, L.carcass);
  addSideFeetGeometry(G, L.shell, L.carcass);
  if (L.legs.length) addCarcassLegs(G, L.shell, L.carcass, L.legs);
  addDividersGeometry(G, L, D);
  L.secs.forEach(c => c.zones.forEach(z => addZoneGeometry(G, c, z, D)));
  addSpacerGeometry(G, L, D);
  addDrawerBackGeometry(G, L);
  addDoorGeometry(G, L.doors, s.D, isPush(s));
  addConnectorGeometry(G, L, D); // остання: обходить усе, що стоїть на стикових боковинах
  return G.result();
}
