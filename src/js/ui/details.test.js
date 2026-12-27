// @vitest-environment jsdom
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { createDetails } from './details.js';
import { setupDom, createTestApp, ref, click } from './test-dom.js';
import { projectDrawings } from '../core/drawings.js';

describe('вікно «Деталі»', () => {
  let app;
  let details;

  beforeEach(() => {
    setupDom();
    app = createTestApp();
    details = createDetails(app);
    click(ref('details-open'));
  });

  const sheet = () => ref('detailsSheet').querySelector('[data-sheet]');

  it('показує список деталей ДСП і креслення першої з таблицею отворів', () => {
    const drawings = projectDrawings(app.store.state);
    expect(ref('detailsList').querySelectorAll('[data-part]')).toHaveLength(drawings.length);
    expect(sheet().dataset.sheet).toBe('1');
    expect(sheet().querySelectorAll('tr[data-hole]')).toHaveLength(drawings[0].holes.length);
    expect(sheet().querySelectorAll('circle[data-hole]')).toHaveLength(drawings[0].holes.length);
  });

  it('вибирає деталь і підсвічує отвір', () => {
    click(ref('detailsList').querySelector('[data-part="2"]'));
    expect(sheet().dataset.sheet).toBe('2');
    click(sheet().querySelector('tr[data-hole="1"] td'));
    expect(sheet().querySelector('circle[data-hole="1"]').classList.contains('is-highlighted')).toBe(true);
    // підказка: по рядку на кожну заповнену клітинку таблиці
    const cells = [...sheet().querySelector('tr[data-hole="1"]').cells].map(c => c.textContent).filter(v => v !== '—');
    const tip = [...sheet().querySelectorAll('.drawing__tip text')].map(el => el.textContent);
    expect(tip.map(line => line.slice(line.indexOf(': ') + 2))).toEqual(cells);
    expect(tip[1]).toMatch(/^Під що: /);
  });

  it('підписує кожен тип кромки своїм кольором', () => {
    app.store.state.settings = { edges: { visible: 2, hidden: 0.4 } };
    details.refresh();
    const names = [...sheet().querySelectorAll('.drawing__band')].map(el => el.textContent);
    // боковина кромкується з усіх чотирьох торців: видимі — 2 мм, решта — 0,4 мм
    expect(names.sort()).toEqual(['ПВХ 0,4 мм', 'ПВХ 0,4 мм', 'ПВХ 2 мм', 'ПВХ 2 мм']);
    expect(sheet().querySelector('.drawing__edge--pvc2')).not.toBeNull();
    expect(sheet().querySelector('.drawing__edge--pvc04')).not.toBeNull();
  });

  it('друкує всі деталі й прибирає аркуші після друку', () => {
    window.print = vi.fn();
    click(document.querySelector('[data-print="all"]'));
    expect(window.print).toHaveBeenCalled();
    expect(document.querySelectorAll('.print-sheet [data-sheet]')).toHaveLength(
      projectDrawings(app.store.state).length,
    );
    window.dispatchEvent(new Event('afterprint'));
    expect(document.querySelector('.print-sheet')).toBeNull();
    details.destroy();
  });
});
