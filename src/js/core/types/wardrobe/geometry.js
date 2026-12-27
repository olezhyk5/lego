import { T, SHELF_SETBACK } from '../../../config/constants.js';
import { geometryBuilder } from '../../common/geometry-builder.js';
import { addCarcassGeometry, plinthZ } from '../../common/carcass.js';
import { LEG, addLegGeometry, addClipGeometry } from '../../common/legs.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry, addDrawerBackGeometry } from '../../common/sections.js';
import { addPulloutRodGeometry } from './pullout-rod.js';
import { addRodGeometry, rodDepths } from './rod.js';

// Геометрія моделі без Three.js, у мм: з неї будує 3D viewer/ і робитимуть експорт (SketchUp, DXF…).
// Формат і координати — Geometry у core/types.js.
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD; // наповнення (перегородки, полиці, штанги, шухляди) — від z = 0 до D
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

  if (L.topZone) {
    const { x, bottom, w } = L.topZone;
    G.panel('part.topZoneShelf', 'shelf', x, bottom - T, 0, w, T, D - SHELF_SETBACK);
  }

  addDividersGeometry(G, L, D);
  const rodZ = rodDepths(L.secs, D);
  L.secs.forEach(c =>
    c.zones.forEach(z => {
      addZoneGeometry(G, c, z, D, L.drawerD);
      if (z.type === 'rod') addRodGeometry(G, c, z.top, rodZ.get(z) ?? D / 2, z.rodColor);
      if (z.type === 'pulloutRod') addPulloutRodGeometry(G, c, z.top, D, z.rodColor);
    }),
  );
  addDrawerBackGeometry(G, L);

  return G.result();
}
