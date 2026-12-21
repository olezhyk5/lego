import { describe, it, expect } from 'vitest';
import { fastenersLast } from './fasteners.js';

describe('fastenersLast', () => {
  it('кріплення в кінці в порядку FASTENERS, решта — у своєму порядку', () => {
    const items = [
      { key: 'part.runner' },
      { key: 'part.drawerFrontScrew' },
      { key: 'part.drawerBottomScrew' },
      { key: 'part.handle' },
      { key: 'part.drawerConfirmat' },
      { key: 'part.rodScrew' },
      { key: 'part.backScrew' },
      { key: 'part.leg' },
    ];
    expect(fastenersLast(items).map(i => i.key)).toEqual([
      'part.runner',
      'part.handle',
      'part.leg',
      'part.backScrew',
      'part.rodScrew',
      'part.drawerConfirmat',
      'part.drawerBottomScrew',
      'part.drawerFrontScrew',
    ]);
  });

  it('без кріплень — той самий порядок', () => {
    const items = [{ key: 'part.rod' }, { key: 'part.runner' }];
    expect(fastenersLast(items)).toEqual(items);
  });
});
