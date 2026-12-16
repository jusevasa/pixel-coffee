import { describe, expect, it } from 'vitest';
import { markDelay, PIXEL_MARKS, pixelDelay } from '@/domain/order/pixel-marks';

describe('pixel marks', () => {
  it('draws the check from its short stroke to its long one', () => {
    expect(PIXEL_MARKS.check[0]).toEqual({ x: 1, y: 6 });
    expect(PIXEL_MARKS.check.at(-1)).toEqual({ x: 13, y: 2 });
  });

  it('draws the cross one diagonal after the other', () => {
    expect(PIXEL_MARKS.cross.slice(0, 6)).toEqual([
      { x: 2, y: 2 },
      { x: 4, y: 4 },
      { x: 6, y: 6 },
      { x: 8, y: 8 },
      { x: 10, y: 10 },
      { x: 12, y: 12 },
    ]);
    expect(PIXEL_MARKS.cross.slice(6)).toEqual([
      { x: 12, y: 2 },
      { x: 10, y: 4 },
      { x: 8, y: 6 },
      { x: 6, y: 8 },
      { x: 4, y: 10 },
      { x: 2, y: 12 },
    ]);
  });

  it('lights each pixel 70ms after the previous one', () => {
    expect(pixelDelay(0)).toBe('0ms');
    expect(pixelDelay(3)).toBe('210ms');
  });

  it('moves the whole mark once its last pixel is lit', () => {
    expect(markDelay('check')).toBe('490ms');
    expect(markDelay('cross')).toBe('840ms');
  });
});
