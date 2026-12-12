import { T } from '../../../config/constants.js';
import { geometryBuilder } from '../../common/geometry-builder.js';
import { addCarcassGeometry, plinthZ } from '../../common/carcass.js';
import { addLegGeometry } from '../../common/legs.js';
import { addSideFeetGeometry } from '../../common/side-feet.js';
import { addZoneGeometry, addDividersGeometry, addDrawerBackGeometry } from '../../common/sections.js';
import { addPulloutRodGeometry } from './pullout-rod.js';

// Розміри, потрібні лише для моделі (у специфікації їх немає), мм
const ROD_R = 12; // радіус штанги
const ROD_DROP = 60; // штанга нижче верху зони

// Геометрія моделі без Three.js, у мм: з неї будує 3D viewer/ і робитимуть експорт (SketchUp, DXF…).
// Формат і координати — Geometry у core/types.js.
export function modelGeometry(s, L) {
  const G = geometryBuilder();
  const D = L.inD; // наповнення (перегородки, полиці, штанги, шухляди) — від z = 0 до D
  addCarcassGeometry(G, s, L.carcass);
  addSideFeetGeometry(G, s.W, s.D);
  if (L.legs.length) addLegGeometry(G, L.legs, s.plinth, plinthZ(s));

  if (L.topZone) {
    const { x, bottom, w } = L.topZone;
    G.panel('part.topZoneShelf', 'shelf', x, bottom - T, 0, w, T, D);
  }

  addDividersGeometry(G, L, D);
  L.secs.forEach(c =>
    c.zones.forEach(z => {
      addZoneGeometry(G, c, z, D);
      if (z.type === 'rod' && c.w > 0) G.rod('part.rod', 'rod', c.x, z.top - ROD_DROP, D / 2, c.w, ROD_R);
      if (z.type === 'pulloutRod') addPulloutRodGeometry(G, c, z.top, D);
    }),
  );
  addDrawerBackGeometry(G, L);

  return G.result();
}
