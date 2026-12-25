// Спільні дані для тестів core/. Не імпортувати в робочий код.
import { expect } from 'vitest';
import { MATERIALS } from '../config/materials.js';
import { PRESETS } from './types/wardrobe/presets.js';
import { PRESETS as KITCHEN_PRESETS } from './types/kitchen/presets.js';
import { clone } from '../utils/helpers.js';
import { createProject } from './project-format.js';

// Дані пресета шафи (поля без version/type); over — перевизначені поля
// Висоти цоколя, під які пораховані очікування в тестах: не залежать від типових значень пресетів
const PLINTH_H = { wardrobe: 80, wardrobe2: 80, komod: 60, tumba: 0, penal: 80 };

export const preset = (name, over = {}) => ({ ...clone(PRESETS[name].data), plinth: PLINTH_H[name], ...over });

// Пресет шафи як проєкт поточної версії формату (version + type)
export const presetProject = (name, over = {}) => createProject('wardrobe', preset(name, over));

// Дані й проєкт пресета так, як їх віддає застосунок (без фіксованих висот) — для тестів пресетів і сховища
export const shippedPreset = name => clone(PRESETS[name].data);
export const shippedProject = name => createProject('wardrobe', shippedPreset(name));

// Основа «цоколь» (боковини до підлоги) — для тестів кришки й корпусу на пресетах, де за замовчуванням ніжки
export const PLINTH = { base: 'plinth' };

// Проєкт шафи поточної версії з довільними секціями
export const project = (sections, dims = {}) =>
  createProject('wardrobe', { W: 1000, H: 2000, D: 600, plinth: 80, ...dims, sections });

export const keys = msgs => msgs.map(m => m.key);

// Плити специфікації поштучно і бокси-плити геометрії в однаковому вигляді:
// 'key|mat|більший×менший|товщина', для боксу два більші розміри — a × b, найменший — товщина
// (склеєний бокс зі stack плит — stack деталей товщиною t / stack).
const sortedPair = (a, b) => [Math.round(a), Math.round(b)].sort((x, y) => y - x).join('×');
const specPieces = P =>
  P.panels
    .flatMap(p => Array(p.q).fill(`${p.key}|${p.mat}|${sortedPair(p.a, p.b)}|${p.t ?? MATERIALS[p.mat].t}`))
    .sort();
const geomPieces = G =>
  G.boxes
    .filter(b => b.kind === 'panel')
    .flatMap(b => {
      const q = b.stack ?? 1;
      const [a, c, t] = [b.w, b.h, b.d].sort((x, y) => y - x);
      return Array(q).fill(`${b.key}|${b.mat}|${sortedPair(a, c)}|${t / q}`);
    })
    .sort();

// Інваріант для експорту: кожна плита специфікації — рівно один бокс у геометрії, і навпаки
export function expectGeometryMatchesParts(G, P) {
  expect(geomPieces(G)).toEqual(specPieces(P));
}

// Кухня: пресет як проєкт і проєкт з довільними модулями
export const kitchenPreset = name => createProject('kitchen', clone(KITCHEN_PRESETS[name].data));
export const kitchen = (modules, fields = {}) =>
  createProject('kitchen', {
    H: 720,
    D: 560,
    legs: 100,
    worktop: { front: 30, left: 0, right: 0 },
    ...fields,
    modules,
  });

// Плити без поля edges — для тестів розмірів (кромку перевіряє core/common/edges.test.js)
export const noEdges = panels =>
  panels.map(p => {
    const c = { ...p };
    delete c.edges;
    return c;
  });

// Плити без полів edges і holes — для тестів розмірів (отвори перевіряє core/common/drawer-holes.test.js)
export const plainPanels = panels =>
  noEdges(panels).map(p => {
    const c = { ...p };
    delete c.holes;
    delete c.grooves;
    return c;
  });

// Проєкт на боковій напрямній (ящик із дном під стінками): для тестів типів, числа яких пораховані під нього.
// Ящик під прихований монтаж перевіряє core/common/drawers.test.js
export const sideRunner = s => ({ ...s, settings: { ...s.settings, drawers: { runner: 'versalitePlus' } } });
