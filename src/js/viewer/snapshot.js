import * as THREE from 'three';
import { buildModel } from './builder.js';

// Малюнок кроку інструкції: лише вказані бокси й циліндри геометрії, нові — виділені кольором. Малюється тим самим
// рендерером поза чергою кадрів; після знімка розмір і сцена повертаються.

const WIDTH = 900;
const HEIGHT = 600;
const FOV = 24;
// напрямок на камеру
const VIEWS = {
  front: [0.55, 0.45, 1],
  rear: [0.55, 0.45, -1],
  below: [0.55, -0.7, 1],
  // майже врівень: при погляді зверху полиця закриває штангу під нею
  level: [0.35, -0.05, 1],
};

/**
 * @returns {(step: { geometry: import('../core/types.js').Geometry, show: number[], highlight: number[],
 *   rods: number[], view: string }) => string | null} JPEG data URL; null — малювати нічого
 */
export function createSnapshot({ renderer, scene, M, hidden, restore }) {
  const camera = new THREE.PerspectiveCamera(FOV, WIDTH / HEIGHT, 10, 100000);
  const background = new THREE.Color(0xffffff);

  return ({ geometry, show, highlight, rods, view }) => {
    if (!show.length && !rods.length) return null;
    const marked = new Set(highlight);
    const boxes = [...new Set([...show, ...highlight])].map(i => {
      const b = geometry.boxes[i];
      return { ...b, move: undefined, ...(marked.has(i) ? { look: 'step' } : {}) };
    });
    const { model } = buildModel(
      {
        geometry: {
          boxes,
          rods: rods.map(i => ({ ...geometry.rods[i], move: undefined, look: 'step' })),
          moves: [],
        },
        annotations: { dims: [], labels: [] },
        bounds: { W: 0, H: 0, D: 0 },
      },
      { showDims: false, M },
    );

    const keep = [scene.background, ...hidden().map(o => o.visible)];
    hidden().forEach(o => (o.visible = false));
    scene.background = background;
    scene.add(model);

    // камера так, щоб описана сфера вмістилась по висоті кадру
    const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
    const distance = sphere.radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2));
    const dir = new THREE.Vector3(...VIEWS[view]).normalize();
    camera.position.copy(sphere.center).addScaledVector(dir, distance);
    camera.lookAt(sphere.center);

    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(WIDTH, HEIGHT, false);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/jpeg', 0.85);

    scene.remove(model);
    model.traverse(o => o.geometry?.dispose());
    scene.background = keep[0];
    hidden().forEach((o, i) => (o.visible = keep[i + 1]));
    renderer.setPixelRatio(ratio);
    restore();
    return url;
  };
}
