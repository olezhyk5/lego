import * as THREE from 'three';
import { LOOKS } from '../config/constants.js';

// Підсвітка кромки: видимі й невидимі торці. Ті самі кольори — у легенді попапу ($colors: edge-visible, edge-hidden)
export const EDGE_MARK_COLORS = { visible: 0xfb923c, hidden: 0x4ade80 };

// Отвори присадки в 3D
export const HOLE_COLOR = 0x2563eb;

export const SCENE_COLORS = {
  background: 0xf4f2ee,
  gridMain: 0xd3cec4,
  gridSub: 0xe4e0d8,
};

// Плити, що стають напівпрозорими в прозорому режимі; фурнітура (ручки, штанги) і ребра лишаються видимими.
const SHEET_MATERIALS = ['wood', 'shelf', 'back', 'backWhite', 'front', 'frontWhite', 'worktop'];
const SHEET_OPACITY = 0.18;
const EDGE_OPACITY = { normal: 0.5, transparent: 0.9 };

export function setTransparent(M, on) {
  SHEET_MATERIALS.forEach(k => {
    M[k].transparent = on;
    M[k].opacity = on ? SHEET_OPACITY : 1;
    M[k].depthWrite = !on; // інакше передні плити ховають задні
    M[k].needsUpdate = true;
  });
  M.edge.opacity = on ? EDGE_OPACITY.transparent : EDGE_OPACITY.normal;
}

// Матеріали за ролями LOOKS (look у геометрії) + службові: hl, edge, dim
export function createMaterials() {
  const M = {
    wood: new THREE.MeshStandardMaterial({ color: 0xdcc29a, roughness: 0.85 }),
    shelf: new THREE.MeshStandardMaterial({ color: 0xe6d2ae, roughness: 0.85 }),
    back: new THREE.MeshStandardMaterial({ color: 0xc4ab86, roughness: 0.95 }),
    backWhite: new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: 0.9 }),
    front: new THREE.MeshStandardMaterial({ color: 0xf2ebdf, roughness: 0.7 }),
    frontWhite: new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: 0.7 }),
    worktop: new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.55 }),
    handle: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.6, roughness: 0.4 }),
    rod: new THREE.MeshStandardMaterial({ color: 0xa3a9b3, metalness: 0.75, roughness: 0.3 }),
    // хром світліший за метал фурнітури (rod): без карти оточення темний метал виглядає чорним
    rodChrome: new THREE.MeshStandardMaterial({ color: 0xc3ccd6, metalness: 0.35, roughness: 0.18 }),
    rodWhite: new THREE.MeshStandardMaterial({ color: 0xf5f5f2, metalness: 0.2, roughness: 0.4 }),
    rodBlack: new THREE.MeshStandardMaterial({ color: 0x1f2023, metalness: 0.4, roughness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xd5dae1, metalness: 0.25, roughness: 0.35 }),
    // деталі, що додаються на кроці інструкції (viewer.snapshot)
    step: new THREE.MeshStandardMaterial({ color: 0xf08a3c, roughness: 0.8 }),
    hl: new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.1, depthWrite: false }),
    edge: new THREE.LineBasicMaterial({ color: 0x7a5c34, transparent: true, opacity: EDGE_OPACITY.normal }),
    dim: new THREE.LineBasicMaterial({ color: 0x374151 }),
    // поверх плит, що торкаються торця: інакше смужку перекриває сусідня плита
    edgeVisible: new THREE.MeshBasicMaterial({ color: EDGE_MARK_COLORS.visible, depthTest: false }),
    edgeHidden: new THREE.MeshBasicMaterial({ color: EDGE_MARK_COLORS.hidden, depthTest: false }),
    // отвори присадки: поверх плит, у яких їх свердлять
    hole: new THREE.MeshBasicMaterial({ color: HOLE_COLOR, depthTest: false }),
  };
  LOOKS.forEach(k => {
    if (!M[k]) console.error(`viewer: немає матеріалу для ролі «${k}»`);
  });
  return M;
}
