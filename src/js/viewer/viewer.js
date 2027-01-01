import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMaterials, setTransparent, SCENE_COLORS } from './materials.js';
import { buildModel } from './builder.js';
import { createMoves } from './moves.js';
import { createSnapshot } from './snapshot.js';

function disposeGroup(g) {
  g.traverse(o => {
    if (o.isSprite) {
      o.material.map && o.material.map.dispose();
      o.material.dispose();
      return;
    } // геометрія спрайтів спільна
    if (o.geometry) o.geometry.dispose();
  });
}

// Створює 3D-в'юер у контейнері. Повертає null, якщо WebGL недоступний.
export function createViewer(container) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch (e) {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE_COLORS.background);
  const camera = new THREE.PerspectiveCamera(38, 1, 10, 60000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;
  controls.zoomToCursor = true; // колесо й щипок наближають туди, куди вказано, а не в центр виробу

  // з r155 світло фізично коректне: множник π зберігає яскравість, підібрану під legacy-режим
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb5ad9f, 0.85 * Math.PI));
  const dl = new THREE.DirectionalLight(0xffffff, 0.55 * Math.PI);
  dl.position.set(2500, 4000, 3500);
  scene.add(dl);
  const dl2 = new THREE.DirectionalLight(0xffffff, 0.25 * Math.PI);
  dl2.position.set(-3000, 1500, -1000);
  scene.add(dl2);
  const grid = new THREE.GridHelper(10000, 50, SCENE_COLORS.gridMain, SCENE_COLORS.gridSub);
  scene.add(grid);

  const M = createMaterials();
  let model = new THREE.Group();
  let dims = null;
  let transparent = false;
  let doorGroups = [];
  scene.add(model);

  // рендер лише на вимогу: коли камера рухається, модель змінилась або висуваються шухляди
  let frame = 0;
  let lastFrame = 0;
  function renderFrame(now) {
    frame = 0;
    const dt = Math.min((now - lastFrame) / 1000, 1 / 30); // після простою — як один звичайний кадр
    lastFrame = now;
    controls.update(); // при інерції сам викличе 'change' → наступний кадр
    const moving = drawers.step(dt);
    renderer.render(scene, camera);
    if (moving) requestRender();
  }
  function requestRender() {
    if (frame) return;
    frame = requestAnimationFrame(renderFrame);
  }

  function resize() {
    const b = container.getBoundingClientRect();
    if (!b.width || !b.height) return;
    renderer.setSize(b.width, b.height);
    camera.aspect = b.width / b.height;
    camera.updateProjectionMatrix();
    requestRender();
  }
  controls.addEventListener('change', requestRender);
  const drawers = createMoves({ dom: renderer.domElement, container, camera, requestRender });
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const takeSnapshot = createSnapshot({ renderer, scene, M, hidden: () => [model, grid], restore: resize });
  // малюнок — завжди з непрозорими плитами, прозорий режим користувача повертається
  const snapshot = step => {
    if (transparent) setTransparent(M, false);
    const url = takeSnapshot(step);
    if (transparent) setTransparent(M, true);
    return url;
  };

  return {
    // Малюнок кроку інструкції (JPEG data URL), див. snapshot.js
    snapshot,
    // data — {geometry, annotations, bounds} з модуля типу (див. main.js)
    rebuild(data, { showDims, showDoors }) {
      disposeGroup(model);
      scene.remove(model);
      let list;
      ({ model, dims, drawers: list } = buildModel(data, { showDims, showDoors, M }));
      doorGroups = list.filter(g => g.userData.move.pivot);
      drawers.setModel(model, dims, list);
      scene.add(model);
      requestRender();
    },
    // перед моделлю іншого проєкту: не переносити на неї відчинені двері й шухляди
    closeAll: () => drawers.closeAll(),
    // b — габарити моделі {W, H, D}
    fit(b) {
      const size = Math.max(b.W, b.H, b.D);
      controls.target.set(0, b.H / 2, 0);
      camera.position.set(b.W * 0.45 + size * 0.25, b.H * 0.7, size * 1.85 + b.D);
      controls.update();
      requestRender();
    },
    setDimsVisible(v) {
      if (dims) dims.visible = v;
      requestRender();
    },
    setDoorsVisible(v) {
      doorGroups.forEach(g => (g.visible = v));
      requestRender();
    },
    // матеріали спільні для всіх перебудов, тож режим переживає rebuild
    setTransparent(v) {
      transparent = v;
      setTransparent(M, v);
      requestRender();
    },
    toBlob(cb) {
      renderer.render(scene, camera); // буфер очищається після кадру — рендеримо синхронно перед зняттям
      renderer.domElement.toBlob(cb);
    },
    // Звільняє все, що тримає в'юер: кадр, спостерігач, обробники OrbitControls, геометрії, матеріали,
    // WebGL-контекст (браузер дає їх обмежену кількість на сторінку) і canvas
    destroy() {
      cancelAnimationFrame(frame);
      frame = 0;
      observer.disconnect();
      drawers.dispose();
      controls.dispose();
      disposeGroup(model);
      scene.remove(model);
      grid.dispose();
      dims = null;
      Object.values(M).forEach(m => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
