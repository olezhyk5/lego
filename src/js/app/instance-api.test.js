// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createConfigurator } from './configurator.js';
import { presetProject } from '../core/presets.js';
import { typeInto } from '../ui/test-dom.js';

// Публічні методи й події екземпляра (без WebGL: в'юера в jsdom немає)

const instances = [];
function mount(options = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const inst = createConfigurator(root, { storage: false, preset: 'wardrobe.komod', ...options });
  instances.push(inst);
  return { root, inst };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {}); // three: «Error creating WebGL context»
  document.body.innerHTML = '';
});
afterEach(() => {
  instances.splice(0).forEach(i => i.destroy());
  vi.restoreAllMocks();
});

describe('getProject / loadProject', () => {
  it('getProject — копія поточного проєкту', () => {
    const { inst } = mount();
    const p = inst.getProject();
    expect(p).toEqual(presetProject('wardrobe.komod'));
    p.W = 1;
    expect(inst.getProject().W).toBe(1000); // зміна копії не чіпає стан
  });

  it('loadProject приймає об’єкт і JSON-рядок', () => {
    const { inst } = mount();
    const tumba = presetProject('wardrobe.tumba');
    expect(inst.loadProject(tumba)).toEqual({ ok: true });
    expect(inst.getProject()).toEqual(tumba);
    const penal = presetProject('wardrobe.penal');
    expect(inst.loadProject(JSON.stringify(penal))).toEqual({ ok: true });
    expect(inst.getProject()).toEqual(penal);
  });

  it('невалідний проєкт — помилки, поточний проєкт не змінюється', () => {
    const { inst } = mount();
    expect(inst.loadProject('{не json')).toEqual({ ok: false, errors: [{ key: 'file.notProject' }] });
    const res = inst.loadProject({ ...presetProject('wardrobe.komod'), W: -5 });
    expect(res.ok).toBe(false);
    expect(!res.ok && res.errors[0]).toMatchObject({ key: 'validate.range', path: ['W'] });
    expect(inst.getProject()).toEqual(presetProject('wardrobe.komod'));
  });

  it('тип, недоступний екземпляру, не відкривається', () => {
    const { inst } = mount({ presets: ['wardrobe'] });
    const res = inst.loadProject(presetProject('kitchen.line240'));
    expect(res).toEqual({
      ok: false,
      errors: [{ key: 'file.typeNotAllowed', params: { type: { key: 'type.kitchen' } } }],
    });
  });
});

describe('getReport', () => {
  it('специфікація й перевірки — ключі й числа', () => {
    const { inst } = mount();
    const R = inst.getReport();
    expect(R.type).toBe('wardrobe');
    expect(R.errors).toEqual([]);
    expect(R.panels.length).toBeGreaterThan(0);
    expect(R.panels[0]).toMatchObject({ key: expect.stringMatching(/^part\./), q: expect.any(Number) });
    expect(R.edges.map(r => r.edge)).toEqual(['pvc1']);
    expect(() => JSON.stringify(R)).not.toThrow();
  });
});

describe('on("change")', () => {
  it('подія після зміни у формі й після loadProject; відписка', () => {
    const { root, inst } = mount();
    const handler = vi.fn();
    const off = inst.on('change', handler);

    typeInto(root.querySelector('[data-ref="W"]'), '1200');
    expect(handler).toHaveBeenCalled();
    const last = handler.mock.calls.at(-1)[0];
    expect(last.project.W).toBe(1200);
    expect(last.report.type).toBe('wardrobe');

    handler.mockClear();
    inst.loadProject(presetProject('wardrobe.tumba'));
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].project).toEqual(presetProject('wardrobe.tumba'));

    off();
    handler.mockClear();
    inst.loadProject(presetProject('wardrobe.penal'));
    expect(handler).not.toHaveBeenCalled();
  });

  it('невідома подія — помилка; помилка в обробнику не ламає конфігуратор', () => {
    const { inst } = mount();
    expect(() => inst.on('nope', () => {})).toThrow();
    inst.on('change', () => {
      throw new Error('site bug');
    });
    expect(inst.loadProject(presetProject('wardrobe.tumba'))).toEqual({ ok: true });
  });

  it('getThumbnail без WebGL — null', async () => {
    const { inst } = mount();
    await expect(inst.getThumbnail({ width: 200 })).resolves.toBeNull();
  });
});
