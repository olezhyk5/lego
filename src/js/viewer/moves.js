import * as THREE from 'three';

// Висування шухляд і відчинення дверей мишею: наведення — трохи, клік — на 90% ходу, повторний клік повертає.
// Частки — від повного ходу (довжини напрямної чи кута), який задає геометрія типу. Шухляда висунута лише одна,
// а дверей можна відчинити кілька, щоб бачити нутрощі.
const HOVER_OUT = 0.08;
const OPEN_OUT = 0.9;
const TAU = 0.07; // стала часу анімації, с
const CLICK_SLOP = 6; // зсув вказівника між натисканням і відпусканням, після якого це вже обертання, px
const EPS = 0.001;

/**
 * @param {{ dom: HTMLElement, container: HTMLElement, camera: THREE.Camera, requestRender: () => void }} p
 */
export function createMoves({ dom, container, camera, requestRender }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  /** @type {THREE.Group[]} */
  let drawers = [];
  /** @type {THREE.Mesh[]} */
  /** @type {Map<THREE.Object3D, THREE.Group>} */
  let lead = new Map(); // група-послідовник → провідна шухляда
  let targets = []; // усі меші моделі: шухляду за дверкою чи боковиною не чіпляємо
  let hovered = null;
  let opened = null;
  const openDoors = new Set();
  let down = null;

  // рухома група під вказівником (найближчий видимий меш має бути її)
  function pick(e) {
    if (!drawers.length) return null;
    const b = dom.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(
      targets.filter(m => m.parent.visible),
      false,
    )[0];
    const g = hit && (lead.get(hit.object.parent) || hit.object.parent);
    return g && drawers.includes(g) ? g : null;
  }

  function retarget() {
    drawers.forEach(g => {
      const open = g === opened || openDoors.has(g);
      g.userData.target = open ? OPEN_OUT : g === hovered ? HOVER_OUT : 0;
    });
    container.classList.toggle('is-pointer', Boolean(hovered));
    requestRender();
  }

  function setHovered(g) {
    if (g === hovered) return;
    hovered = g;
    retarget();
  }

  function onMove(e) {
    // наведення є лише в миші; під час обертання камери (затиснута кнопка) не підсвічуємо
    if (e.pointerType !== 'mouse' || e.buttons) return;
    setHovered(pick(e));
  }
  function onDown(e) {
    down = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
  function onUp(e) {
    const d = down;
    down = null;
    if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > CLICK_SLOP) return;
    const g = pick(e);
    if (!g) return;
    if (g.userData.move.pivot) openDoors.has(g) ? openDoors.delete(g) : openDoors.add(g);
    else opened = opened === g ? null : g;
    retarget();
  }
  function onLeave() {
    setHovered(null);
  }

  dom.addEventListener('pointermove', onMove);
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointerup', onUp);
  dom.addEventListener('pointerleave', onLeave);

  return {
    // нова модель: усі шухляди засунуті, двері зачинені
    /** @param {THREE.Group} model @param {THREE.Object3D} dims @param {THREE.Group[]} list */
    setModel(model, dims, list) {
      // групи з follow (середні частини напрямних) рухаються з провідною, вказівником не тягнуться
      lead = new Map();
      drawers = list.filter(g => g.userData.move.follow === undefined);
      drawers.forEach(g => Object.assign(g.userData, { t: 0, target: 0, followers: [] }));
      list.forEach(g => {
        const { follow } = g.userData.move;
        if (follow === undefined) return;
        list[follow].userData.followers.push(g);
        lead.set(g, list[follow]);
      });
      hovered = opened = null;
      openDoors.clear();
      container.classList.remove('is-pointer');
      targets = [];
      model.traverse(o => {
        if (o instanceof THREE.Mesh && !isIn(o, dims)) targets.push(o);
      });
    },
    // крок анімації за dt секунд; true — ще рухаються, потрібен наступний кадр
    /** @param {number} dt */
    step(dt) {
      const k = 1 - Math.exp(-dt / TAU);
      let moving = false;
      drawers.forEach(g => {
        const u = g.userData;
        if (u.t === u.target) return;
        u.t += (u.target - u.t) * k;
        if (Math.abs(u.target - u.t) < EPS) u.t = u.target;
        else moving = true;
        [g, ...u.followers].forEach(f => place(f, u.t));
      });
      return moving;
    },
    dispose() {
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointerleave', onLeave);
      drawers = targets = [];
      lead.clear();
    },
  };
}

const UP = new THREE.Vector3(0, 1, 0);

// Положення групи на частці t її ходу: шухляда зсувається, двері повертаються навколо осі петель
function place(g, t) {
  const { dir, travel, pivot, angle } = g.userData.move;
  if (!pivot) return void g.position.copy(dir).multiplyScalar(travel * t);
  g.rotation.y = angle * t;
  g.position
    .copy(pivot)
    .applyAxisAngle(UP, angle * t)
    .negate()
    .add(pivot);
}

function isIn(o, root) {
  for (let p = o; p; p = p.parent) if (p === root) return true;
  return false;
}
