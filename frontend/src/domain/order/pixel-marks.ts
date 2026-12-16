export type PixelMarkKind = 'check' | 'cross';

export interface PixelCell {
  x: number;
  y: number;
}

const PIXEL_STEP_MS = 70;

export const PIXEL_MARKS: Record<PixelMarkKind, readonly PixelCell[]> = {
  check: [
    { x: 1, y: 6 },
    { x: 3, y: 8 },
    { x: 5, y: 10 },
    { x: 7, y: 8 },
    { x: 9, y: 6 },
    { x: 11, y: 4 },
    { x: 13, y: 2 },
  ],
  cross: [
    { x: 2, y: 2 },
    { x: 4, y: 4 },
    { x: 6, y: 6 },
    { x: 8, y: 8 },
    { x: 10, y: 10 },
    { x: 12, y: 12 },
    { x: 12, y: 2 },
    { x: 10, y: 4 },
    { x: 8, y: 6 },
    { x: 6, y: 8 },
    { x: 4, y: 10 },
    { x: 2, y: 12 },
  ],
};

export function pixelDelay(index: number): string {
  return `${index * PIXEL_STEP_MS}ms`;
}

export function markDelay(kind: PixelMarkKind): string {
  return pixelDelay(PIXEL_MARKS[kind].length);
}
