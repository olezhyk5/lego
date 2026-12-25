import { describe, it, expect } from 'vitest';
import { geometryBuilder } from './geometry-builder.js';

describe('geometryBuilder — рухомі групи', () => {
  it('бокси й циліндри всередині moving отримують індекс групи, поза нею — ні', () => {
    const G = geometryBuilder();
    G.panel('part.side', 'wood', 0, 0, 0, 16, 100, 100);
    G.moving([0, 0, 1], 400, () => {
      G.panel('part.drawerFront', 'front', 0, 0, 0, 100, 100, 16);
      G.hardware('part.handle', 'handle', 0, 0, 16, 50, 12, 18);
      G.rod('part.rod', 'rod', 0, 0, 0, 100, 12);
    });
    G.moving([1, 0, 0], 250, () => G.hardware('part.handle', 'handle', 0, 0, 0, 1, 1, 1));
    G.hardware('part.leg', 'steel', 0, 0, 0, 1, 1, 1);
    const { boxes, rods, moves } = G.result();
    expect(moves).toEqual([
      { dir: [0, 0, 1], travel: 400 },
      { dir: [1, 0, 0], travel: 250 },
    ]);
    expect(boxes.map(b => b.move)).toEqual([undefined, 0, 0, 1, undefined]);
    expect(rods[0].move).toBe(0);
  });

  it('група з follow рухається за провідною; moving повертає індекс групи', () => {
    const G = geometryBuilder();
    const lead = G.moving([0, 0, 1], 400, () => {});
    const half = G.moving([0, 0, 1], 200, () => G.hardware('part.runner', 'handle', 0, 0, 0, 1, 1, 1), lead);
    expect([lead, half]).toEqual([0, 1]);
    expect(G.result().moves).toEqual([
      { dir: [0, 0, 1], travel: 400 },
      { dir: [0, 0, 1], travel: 200, follow: 0 },
    ]);
    expect(G.result().boxes[0].move).toBe(1);
  });

  it('без рухомих груп — порожній список і жодного поля move', () => {
    const G = geometryBuilder();
    G.panel('part.side', 'wood', 0, 0, 0, 16, 100, 100);
    const { boxes, moves } = G.result();
    expect(moves).toEqual([]);
    expect('move' in boxes[0]).toBe(false);
  });
});

describe('bore — отвір із запасним місцем', () => {
  const hole = { y: 100, z: 200, axis: 'x', d: 2.5, depth: 8 };
  const alt = { z: 191 };

  it('навпроти (з іншої пласті тієї ж плити) вже є отвір — береться запасне місце', () => {
    const G = geometryBuilder();
    G.bore({ ...hole, x: 582, dir: 1 }, alt); // плита 582–600, навпроти ще нічого
    G.bore({ ...hole, x: 600, dir: -1 }, alt); // інша пласть тієї ж плити
    expect(G.result().bores.map(b => b.z)).toEqual([200, 191]);
  });

  it('отвори в різних плитах не заважають', () => {
    const G = geometryBuilder();
    G.bore({ ...hole, x: 582, dir: 1 }, alt);
    G.bore({ ...hole, x: 900, dir: -1 }, alt);
    expect(G.result().bores.map(b => b.z)).toEqual([200, 200]);
  });
});
