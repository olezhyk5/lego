// @vitest-environment jsdom
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { createInstruction } from './instruction.js';
import { setupDom, createTestApp, ref, click } from './test-dom.js';
import { projectReport } from '../core/export.js';

describe('кнопка «Інструкція PDF»', () => {
  let app;
  let instruction;
  let pdf;
  const load = () => Promise.resolve(pdf);

  beforeEach(() => {
    vi.useFakeTimers();
    setupDom();
    app = createTestApp();
    pdf = { download: vi.fn() };
    instruction = createInstruction(app, { load });
  });
  afterEach(() => {
    instruction.destroy();
    vi.useRealTimers();
  });

  const press = async () => {
    click(ref('instruction'));
    await vi.runAllTimersAsync();
  };

  const tables = definition => definition.content.filter(b => b.table).map(b => b.table.body);
  const pictures = definition => definition.content.flatMap(b => b.stack ?? [b]).filter(b => b.image !== undefined);
  const steps = definition => definition.content.filter(b => b.unbreakable);

  it('завантажує PDF із комплектацією, інструментом і кроками (без WebGL — без малюнків)', async () => {
    await press();
    const [definition, name] = pdf.download.mock.calls[0];
    expect(name).toBe('shafa-1800x2400x600-instrukciya.pdf');
    const { P } = projectReport(app.store.state);
    const [parts, items] = tables(definition);
    // рядок заголовка + рядки специфікації
    expect(parts).toHaveLength(P.panels.length + 1);
    expect(items).toHaveLength(P.items.length + 1);
    expect(steps(definition)[0].stack[0].text).toBe('1. Розпакуйте й перевірте комплект');
    expect(pictures(definition)).toHaveLength(0);
    expect(ref('instruction').disabled).toBe(false);
  });

  it('малюнки кроків бере з в’юера', async () => {
    instruction.destroy();
    app.viewer = { snapshot: vi.fn(() => 'data:image/jpeg;base64,AA==') };
    instruction = createInstruction(app, { load });
    await press();
    expect(pictures(pdf.download.mock.calls[0][0]).length).toBeGreaterThan(1);
  });

  it('з помилками в проєкті не завантажує', async () => {
    app.store.state.W = 10;
    await press();
    expect(pdf.download).not.toHaveBeenCalled();
  });
});
