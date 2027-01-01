import { T, SHELF_SETBACK } from '../../../config/constants.js';
import { geometryBuilder } from '../../common/geometry-builder.js';
import { addSpacerGeometry } from '../../common/inner-drawers.js';
import { addCarcassGeometry, addCarcassLegs } from '../../common/carcass.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry, addDrawerBackGeometry } from '../../common/section-build.js';
import { addDoorGeometry } from '../../common/door-build.js';
import { isPush } from '../../common/opening.js';
import { addConnectorGeometry } from '../../common/connectors.js';
import { addPulloutRodGeometry } from './pullout-rod.js';
import { topZoneSpans } from './top-zone.js';
import { addRodGeometry, rodDepths } from './rod.js';

// Геометрія моделі без Three.js, у мм: з неї будує 3D viewer/ і робитимуть експорт (SketchUp, DXF…).
// Формат і координати — Geometry у core/types.js.
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD; // наповнення (перегородки, полиці, штанги, шухляди) — від z = 0 до D
  addCarcassGeometry(G, L.shell, L.carcass);
  addSideFeetGeometry(G, L.shell, L.carcass);
  if (L.legs.length) addCarcassLegs(G, L.shell, L.carcass, L.legs);

  if (L.topZone) {
    const { bottom } = L.topZone;
    topZoneSpans(L.topZone).forEach(({ x, w }) =>
      G.panel('part.topZoneShelf', 'shelf', x, bottom - T, 0, w, T, D - SHELF_SETBACK),
    );
  }

  addDividersGeometry(G, L, D);
  const rodZ = rodDepths(L.secs, D);
  L.secs.forEach(c =>
    c.zones.forEach(z => {
      addZoneGeometry(G, c, z, D);
      if (z.type === 'rod') addRodGeometry(G, c, z.top, rodZ.get(z) ?? D / 2, z.rodColor);
      if (z.type === 'pulloutRod') addPulloutRodGeometry(G, c, z.top, D, z.rodColor);
    }),
  );
  addSpacerGeometry(G, L, D);
  addDrawerBackGeometry(G, L);
  addDoorGeometry(G, L.doors, s.D, isPush(s));

  addConnectorGeometry(G, L, D); // остання: обходить усе, що стоїть на стикових боковинах
  return G.result();
}
