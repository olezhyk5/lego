import { describe, it, expect } from 'vitest';
import { crc32, zip } from './zip.js';

const bytes = text => new TextEncoder().encode(text);

describe('crc32', () => {
  it('збігається з еталонним значенням CRC-32', () => {
    expect(crc32(bytes('123456789'))).toBe(0xcbf43926);
  });
});

describe('zip', () => {
  const out = zip([
    { name: 'a/1.mpr', text: 'abc' },
    { name: '2.mpr', text: '' },
  ]);
  const view = new DataView(out.buffer);

  it('пише локальні заголовки, каталог і кінець архіву', () => {
    // (30 + 7 + 3) + (30 + 5 + 0) = 75 — початок каталогу; (46 + 7) + (46 + 5) = 104 — його розмір; 22 — кінець
    expect(out.length).toBe(75 + 104 + 22);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(75, true)).toBe(0x02014b50);
    const end = out.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    expect(view.getUint32(end + 12, true)).toBe(104);
    expect(view.getUint32(end + 16, true)).toBe(75);
  });

  it('зберігає вміст без стиснення', () => {
    expect(new TextDecoder().decode(out.slice(37, 40))).toBe('abc');
  });
});
