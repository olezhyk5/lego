import * as THREE from 'three';

// Чи стоїть шухляда за дверима — за положенням зачинених дверей і засунутої шухляди, без знання типу меблів.
const MIN_OVERLAP = 20; // менше перекриття — сусідня секція чи зона, мм
const MAX_GAP = 100; // далі за дверима — інший ряд кухні навпроти, мм

/**
 * @param {THREE.Group} drawer рухома група з userData.move.dir
 * @param {THREE.Group} door зачинені двері
 */
export function isBehind(drawer, door) {
  const a = new THREE.Box3().setFromObject(drawer);
  const b = new THREE.Box3().setFromObject(door);
  // двері тонкі вздовж своєї нормалі; шухляда за ними висувається вздовж неї ж
  const size = b.getSize(new THREE.Vector3());
  const [normal, across] = size.x < size.z ? ['x', 'z'] : ['z', 'x'];
  const overlap = k => Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k]);
  return (
    Math.abs(drawer.userData.move.dir[normal]) > 0.5 &&
    overlap(across) > MIN_OVERLAP &&
    overlap('y') > MIN_OVERLAP &&
    overlap(normal) > -MAX_GAP
  );
}
