import sharp from 'sharp';

export interface PixelGrid {
  palette: Record<string, string>;
  rows: string[];
}

const GRID_SIZE = 32;
const TRANSPARENT = '.';
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePalette(raw: Record<string, unknown>): Record<string, string> {
  const palette: Record<string, string> = {};
  for (const [key, color] of Object.entries(raw)) {
    if (key.length !== 1 || key === TRANSPARENT) {
      throw new Error(`La clave "${key}" de la paleta debe ser un solo carácter distinto de "."`);
    }
    if (typeof color !== 'string' || !HEX_COLOR.test(color)) {
      throw new Error(`El color del carácter "${key}" debe tener el formato #RRGGBB`);
    }
    palette[key] = color;
  }
  return palette;
}

function parseRow(row: unknown, index: number, palette: Record<string, string>): string {
  const label = `fila ${index + 1}`;
  if (typeof row !== 'string' || row.length !== GRID_SIZE) {
    throw new Error(`La ${label} debe tener ${GRID_SIZE} caracteres`);
  }
  for (const char of row) {
    if (char !== TRANSPARENT && !Object.hasOwn(palette, char)) {
      throw new Error(`El carácter "${char}" de la ${label} no está en la paleta`);
    }
  }
  return row;
}

export function parseGrid(json: unknown): PixelGrid {
  if (!isRecord(json) || !isRecord(json.palette) || !Array.isArray(json.rows)) {
    throw new Error('La cuadrícula debe tener "palette" y "rows"');
  }
  const palette = parsePalette(json.palette);
  const rawRows: unknown[] = json.rows;
  if (rawRows.length !== GRID_SIZE) {
    throw new Error(`La cuadrícula tiene ${rawRows.length} filas y debe tener ${GRID_SIZE}`);
  }
  const rows = rawRows.map((row, index) => parseRow(row, index, palette));
  return { palette, rows };
}

function rgb(color: string): [number, number, number] {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

export function renderGrid(grid: PixelGrid, size: number): Promise<Buffer> {
  const pixels = Buffer.alloc(GRID_SIZE * GRID_SIZE * 4);
  grid.rows.forEach((row, y) => {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const key = row[x];
      if (key === TRANSPARENT) continue;
      pixels.set([...rgb(grid.palette[key]), 255], (y * GRID_SIZE + x) * 4);
    }
  });
  return sharp(pixels, { raw: { width: GRID_SIZE, height: GRID_SIZE, channels: 4 } })
    .resize(size, size, { kernel: 'nearest' })
    .webp({ lossless: true })
    .toBuffer();
}
