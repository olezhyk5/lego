import { describe, it, expect } from 'vitest';
import { PRESETS } from './presets.js';
import { T } from '../../../config/constants.js';
import { carcass } from '../../common/carcass.js';
import { computeLayout, drawerFront } from './layout.js';
import { sideRunner, preset, project, keys } from '../../test-fixtures.js';

describe('drawerFront', () => {
  it('віднімає зазори між фасадами', () => {
    expect(drawerFront(600, 3)).toBe(196); // (600 - 4*3) / 3
  });
});

describe('computeLayout — пресет «Шафа 3 секції»', () => {
  const L = computeLayout(preset('wardrobe'));

  it('рахує внутрішні розміри', () => {
    expect(L.innerW).toBe(1800 - 4 * T); // 2 боковини + 2 перегородки
    expect(L.y0).toBe(80 + T);
    expect(L.yTop).toBe(2400 - T);
    expect(L.Hin).toBe(2284); // 2400 - 18 - (80 + 18)
  });

  it('ділить залишок ширини між «авто»-секціями', () => {
    expect(L.secs.map(c => c.w)).toEqual([564, 600, 564]); // (1728 - 600) / 2
    expect(L.secs.map(c => c.x)).toEqual([T, T + 564 + T, T + 564 + T + 600 + T]);
  });

  it('ділить залишок висоти між «авто»-зонами з урахуванням полиць між зонами', () => {
    expect(L.secs[0].zones.map(z => z.h)).toEqual([400, 924, 924]); // (2284 - 2*18 - 400) / 2
    expect(L.secs[1].zones.map(z => z.h)).toEqual([400, 1248, 600]); // 2284 - 2*18 - 400 - 600
    expect(L.secs[2].zones.map(z => z.h)).toEqual([400, 1866]); // 2284 - 18 - 400
  });

  it('розставляє зони зверху вниз', () => {
    const [z1, z2, z3] = L.secs[1].zones;
    expect(z1.top).toBe(L.yTop);
    expect(z1.bottom).toBe(L.yTop - 400);
    expect(z2.top).toBe(z1.bottom - T);
    expect(z2.bottom).toBe(z2.top - 1248);
    expect(z3.top).toBe(z2.bottom - T);
    expect(z3.bottom).toBe(L.y0);
  });

  it('без помилок; попередження лише про низькі опори (тестова висота цоколя 80)', () => {
    expect(L.errs).toEqual([]);
    expect(L.warns).toEqual([{ key: 'check.legsLow', params: { h: 80, min: 90 } }]);
  });
});

describe('computeLayout — повідомлення', () => {
  it('повертає {key, params} без готового тексту', () => {
    const L = computeLayout(project([{ width: 'auto', zones: [{ type: 'rod', height: 'auto' }] }], { W: 1500 }));
    const msg = L.warns.find(m => m.key === 'check.wideSection');
    expect(msg).toEqual({
      key: 'check.wideSection',
      params: { name: { key: 'section.name', params: { n: 1 } }, w: 1464 }, // 1500 - 2*18
    });
  });

  it('замалі габарити', () => {
    expect(keys(computeLayout(preset('tumba')).errs)).toEqual([]);
    const s = preset('tumba');
    s.W = 200;
    expect(keys(computeLayout(s).errs)).toContain('check.tooSmall');
  });

  it('фіксовані ширини не вміщаються', () => {
    const s = preset('wardrobe');
    s.sections[0].width = 1200;
    const err = computeLayout(s).errs.find(m => m.key === 'check.widthsOverflow');
    expect(err.params.auto).toBe(-72); // 1800 - 4*18 - 600 - 1200
  });

  it('усі ширини фіксовані, але сума не збігається', () => {
    const s = project([
      { width: 400, zones: [{ type: 'empty', height: 'auto' }] },
      { width: 400, zones: [{ type: 'empty', height: 'auto' }] },
    ]);
    expect(keys(computeLayout(s).errs)).toContain('check.widthsMismatch');
  });

  it('усі висоти фіксовані, але сума не збігається', () => {
    const s = project([{ width: 'auto', zones: [{ type: 'empty', height: 500 }] }]);
    expect(keys(computeLayout(s).errs)).toContain('check.heightsMismatch');
  });

  it('фіксовані висоти не вміщаються', () => {
    // доступно 1866 мм (H 2000 − цоколь − 2 плити − полиця між зонами), на «авто» лишається 16 < 60
    const s = project([
      {
        width: 'auto',
        zones: [
          { type: 'empty', height: 1850 },
          { type: 'empty', height: 'auto' },
        ],
      },
    ]);
    expect(keys(computeLayout(s).errs)).toContain('check.heightsOverflow');
  });

  it('вузька та широка секції', () => {
    const narrow = project([
      { width: 200, zones: [{ type: 'empty', height: 'auto' }] },
      { width: 'auto', zones: [{ type: 'empty', height: 'auto' }] },
    ]);
    expect(keys(computeLayout(narrow).warns)).toContain('check.narrowSection');
    const wide = project([{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }], { W: 1200 });
    expect(keys(computeLayout(wide).warns)).toContain('check.wideSection');
  });

  it('низька зона під штангу', () => {
    const s = project([
      {
        width: 'auto',
        zones: [
          { type: 'rod', height: 700 },
          { type: 'empty', height: 'auto' },
        ],
      },
    ]);
    expect(keys(computeLayout(s).warns)).toContain('check.rodLow');
  });

  it('шухляди: замалі, завеликі, зависоко', () => {
    const small = project([{ width: 'auto', zones: [{ type: 'drawers', count: 10, height: 'auto' }] }], { H: 900 });
    expect(keys(computeLayout(small).warns)).toContain('check.drawerSmall');
    const large = project([{ width: 'auto', zones: [{ type: 'drawers', count: 1, height: 'auto' }] }], { H: 900 });
    expect(keys(computeLayout(large).warns)).toContain('check.drawerLarge');
    const high = project([{ width: 'auto', zones: [{ type: 'drawers', count: 8, height: 'auto' }] }]);
    expect(keys(computeLayout(high).warns)).toContain('check.drawersHigh');
  });

  it('затісно між полицями', () => {
    const s = project([{ width: 'auto', zones: [{ type: 'shelves', count: 15, height: 'auto' }] }]);
    expect(keys(computeLayout(s).warns)).toContain('check.shelvesTight');
  });

  it('кількість у зоні не менша за 1', () => {
    const s = project([{ width: 'auto', zones: [{ type: 'shelves', count: 0, height: 'auto' }] }]);
    expect(computeLayout(s).secs[0].zones[0].cnt).toBe(1);
  });
});

describe('carcass — кришка', () => {
  const s = { W: 1800, H: 2400, plinth: 80 };

  it('за замовчуванням (поля немає, старі файли) — між боковинами, одинарна', () => {
    // боковини на всю висоту 2400; кришка 1800 - 2*18 = 1764, починається після лівої боковини
    // задня стінка від низу дна: 2400 - 2 - 80; глибина кришки = D
    expect(carcass({ ...s, D: 600 })).toEqual({
      base: 'plinth', // поля немає → цоколь
      mount: 'between',
      double: false,
      overhang: { back: 0, front: 0, left: 0, right: 0 },
      topT: 18,
      topQ: 1,
      sideH: 2400,
      topW: 1764,
      topX: 18,
      topD: 600,
      topZ: 0,
      backH: 2318,
      floorY: 0, // без lift — від підлоги
      plinthH: 79, // 80 - 1 (зазор від підлоги)
      plinthQ: 1, // задня стінка є → лише передня планка
      bottomY: 80, // дно на цоколі
      bottomD: 600, // дно на всю глибину
    });
  });

  it('lift (ніжки в торці боковин): боковини й цоколь коротші й підняті, задня стінка та кришка — ні', () => {
    // 2400 - 8 = 2392; цоколь 80 - 8 = 72
    expect(carcass({ ...s, D: 600 }, 8)).toMatchObject({ floorY: 8, sideH: 2392, plinthH: 71, backH: 2318 });
    // над боковинами з виступом ззаду: боковини 2400 - 18 - 8 = 2374, задня стінка до верху боковин 2400 - 18 - 2 - 80
    expect(carcass({ ...s, D: 600, top: { mount: 'over', overhang: { back: 10 } } }, 8)).toMatchObject({
      sideH: 2374,
      backH: 2300,
    });
  });

  it('без цоколя дно не нижче низу боковин: bottomY = lift, задня стінка від нього', () => {
    // max(0, 8) = 8; задня стінка 2400 - 2 - 8 = 2390
    expect(carcass({ ...s, D: 600, plinth: 0 }, 8)).toMatchObject({ bottomY: 8, plinthH: 0, backH: 2390 });
    // основа нижча за ніжку (5 < 8): теж 8
    expect(carcass({ ...s, D: 600, plinth: 5 }, 8)).toMatchObject({ bottomY: 8, plinthH: 0 });
  });

  it('над боковинами', () => {
    // кришка на всю ширину 1800 від x = 0; боковини 2400 - 18 = 2382
    expect(carcass({ ...s, top: { mount: 'over' } })).toMatchObject({ sideH: 2382, topW: 1800, topX: 0 });
  });

  it('потовщена між боковинами — товщина 2 × 18, дві плити, боковини не змінюються', () => {
    expect(carcass({ ...s, top: { double: true } })).toMatchObject({ topT: 36, topQ: 2, sideH: 2400, topW: 1764 });
  });

  it('потовщена над боковинами — боковини коротші на 2 × 18', () => {
    // 2400 - 36 = 2364
    expect(carcass({ ...s, top: { mount: 'over', double: true } })).toMatchObject({
      topT: 36,
      sideH: 2364,
      topW: 1800,
    });
  });

  it('невідомі значення — як за замовчуванням', () => {
    expect(carcass({ ...s, top: { mount: 'foo', double: 'yes' } })).toMatchObject({ mount: 'between', double: false });
    expect(carcass({ ...s, top: 'over' }).mount).toBe('between');
  });

  describe('виступи кришки', () => {
    const over = overhang => carcass({ ...s, D: 600, top: { mount: 'over', overhang } });

    it('над боковинами: кришка ширша й глибша на виступи і зсунута ліворуч / назад', () => {
      const c = over({ back: 10, front: 20, left: 30, right: 40 });
      expect(c.overhang).toEqual({ back: 10, front: 20, left: 30, right: 40 });
      expect(c.topW).toBe(1870); // 1800 + 30 + 40
      expect(c.topX).toBe(-30);
      expect(c.topD).toBe(630); // 600 + 10 + 20
      expect(c.topZ).toBe(-10);
      expect(c.sideH).toBe(2382); // боковини не змінюються
    });

    it('виступ ззаду — задня стінка закінчується під кришкою', () => {
      expect(over({ back: 10 }).backH).toBe(2300); // 2400 - 18 - 2 - 80
      expect(carcass({ ...s, top: { mount: 'over', double: true, overhang: { back: 5 } } }).backH).toBe(2282); // 2400 - 36 - 2 - 80
    });

    it('без виступу ззаду задня стінка до верху корпусу, навіть з іншими виступами', () => {
      expect(over({ front: 20, left: 30 }).backH).toBe(2318); // 2400 - 2 - 80
    });

    it('між боковинами виступи ігноруються', () => {
      const c = carcass({ ...s, D: 600, top: { mount: 'between', overhang: { back: 10, front: 20, left: 30 } } });
      expect(c.overhang).toEqual({ back: 0, front: 0, left: 0, right: 0 });
      expect(c).toMatchObject({ topW: 1764, topX: 18, topD: 600, topZ: 0, backH: 2318 });
    });

    it("від'ємні, нечислові й відсутні значення → 0", () => {
      expect(over({ back: -5, front: 'abc', left: null }).overhang).toEqual({ back: 0, front: 0, left: 0, right: 0 });
      expect(over('10').overhang).toEqual({ back: 0, front: 0, left: 0, right: 0 });
      expect(over({ front: '25' }).overhang.front).toBe(25);
    });
  });

  it('кріплення не змінює внутрішній простір', () => {
    const a = computeLayout(preset('wardrobe'));
    const b = computeLayout({ ...preset('wardrobe'), top: { mount: 'over' } });
    expect(b.Hin).toBe(a.Hin);
    expect(b.secs.map(c => c.w)).toEqual(a.secs.map(c => c.w));
  });

  it('потовщена кришка забирає 18 мм внутрішньої висоти', () => {
    const L = computeLayout({ ...preset('wardrobe'), top: { double: true } });
    expect(L.yTop).toBe(2364); // 2400 - 2*18
    expect(L.Hin).toBe(2266); // 2364 - (80 + 18)
    expect(L.secs[0].zones[0].top).toBe(2364);
  });
});

describe('computeLayout — шухляди на напрямних', () => {
  it('мілкий корпус: шухляда 280 - 50 = 230 → 200 (ряд) < 250', () => {
    const L = computeLayout(
      project([{ width: 'auto', zones: [{ type: 'drawers', count: 3, height: 'auto' }] }], { D: 280 }),
    );
    expect(keys(L.warns)).toContain('check.drawerShallow');
  });

  it('широка секція: фасад 1200 - 2*18 - 2*3 = 1158 > 1000', () => {
    const L = computeLayout(
      project([{ width: 'auto', zones: [{ type: 'drawers', count: 3, height: 'auto' }] }], { W: 1200 }),
    );
    expect(L.warns).toContainEqual(
      expect.objectContaining({ key: 'check.drawerWide', params: expect.objectContaining({ w: 1158 }) }),
    );
  });
});

describe('computeLayout — опори', () => {
  const one = fields => computeLayout(project([{ width: 'auto', zones: [{ type: 'empty', height: 'auto' }] }], fields));

  it('ніжки нижче 90 — попередження; на цоколі тієї ж висоти — ні', () => {
    expect(one({ base: 'legs', plinth: 60 }).warns).toContainEqual({
      key: 'check.legsLow',
      params: { h: 60, min: 90 },
    });
    expect(keys(one({ base: 'legs', plinth: 90 }).warns)).not.toContain('check.legsLow');
    expect(keys(one({ plinth: 60 }).warns)).not.toContain('check.legsLow');
  });

  it('внутрішня висота не залежить від основи: 2000 - 18 - (80 + 18)', () => {
    expect(one({ base: 'legs' }).Hin).toBe(1884);
    expect(one({}).Hin).toBe(1884);
  });

  it('на цоколі рядів ніжок немає', () => expect(one({}).legs).toEqual([]));
});

describe('computeLayout — розсувні двері', () => {
  const D_OF = doors => computeLayout({ ...preset('wardrobe'), doors }).inD;

  it('наповнення втоплене на 100 мм від переднього краю: 600 - 100', () => {
    expect(D_OF('sliding')).toBe(500);
  });

  it.each([undefined, 'none'])('doors = %s — на всю глибину корпусу', doors => {
    expect(D_OF(doors)).toBe(600);
  });

  it('розпашні двері: 600 - 18 - 3', () => {
    expect(D_OF('hinged')).toBe(579);
  });

  it('шухляди — від втопленої глибини: 400 - 100 - 50 = 250 (ряд) — норма; 280 - 100 - 50 = 130 → 100 < 250', () => {
    const drawers = D =>
      keys(
        computeLayout(
          sideRunner(
            project([{ width: 'auto', zones: [{ type: 'drawers', count: 3, height: 'auto' }] }], {
              D,
              doors: 'sliding',
            }),
          ),
        ).warns,
      );
    expect(drawers(400)).not.toContain('check.drawerShallow');
    expect(drawers(280)).toContain('check.drawerShallow');
  });
});

// Дві зони шухляд підряд: плити між ними немає, фасади йдуть суцільним рядом із зазором GAP.
// project(): W 1000, H 2000, цоколь 80 → y0 = 98, верх 2000 - 18 = 1982, Hin = 1884.
describe('computeLayout — сусідні зони шухляд', () => {
  const s = project([
    {
      width: 'auto',
      zones: [
        { type: 'drawers', count: 1, height: 300 },
        { type: 'drawers', count: 2, height: 400 },
        { type: 'shelves', count: 2, height: 'auto' },
      ],
    },
  ]);
  const [z1, z2, z3] = computeLayout(s).secs[0].zones;

  it('плита лише між шухлядами й полицями', () => {
    expect([z1.shelfBelow, z2.shelfBelow, z3.shelfBelow]).toEqual([false, true, false]);
    expect(z3.h).toBe(1166); // 1884 - 1*T - 300 - 400
  });

  it('зони шухляд стикуються без плити', () => {
    expect(z1.top).toBe(1982);
    expect(z2.top).toBe(z1.bottom); // 1682
    expect(z3.top).toBe(z2.bottom - T); // 1282 - 18
  });

  it('на стику зон — половина зазору з кожного боку', () => {
    expect(z1.front).toBe(295.5); // 300 - 3 зверху - 1.5 знизу
    expect(z1.gapBottom).toBe(1.5);
    expect(z2.front).toBe(196.25); // (400 - 1.5 зверху - 3 знизу - 3 між фасадами) / 2
    expect(z2.gapBottom).toBe(3);
  });
});

describe('drawerFront — зазори по краях зони', () => {
  it('за замовчуванням GAP зверху й знизу', () => {
    expect(drawerFront(400, 2)).toBe(195.5); // (400 - 3*3) / 2
  });

  it('на стику із сусідньою зоною шухляд — половина зазору', () => {
    expect(drawerFront(400, 2, 4.5)).toBe(196.25); // (400 - 4.5 - 3) / 2
  });
});

it('типова висота цоколя в пресетах — 100, тумба — без основи', () => {
  const heights = Object.fromEntries(Object.entries(PRESETS).map(([id, p]) => [id, p.data.plinth]));
  expect(heights).toEqual({ wardrobe: 100, wardrobe2: 100, komod: 100, tumba: 0, penal: 100 });
});
