import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { parseGrid, renderGrid } from './grids';

const SOURCE_DIR = path.join(__dirname, 'source');
const CATALOG_SLUGS = [
  'abuelo-tipica',
  'aeropress-forzuda',
  'borbon-rosado',
  'cafeto-colombia',
  'castillo-cafetero',
  'caturra-chiquito',
  'chemex-de-corbatin',
  'chiva-cafetera',
  'cold-brew-polar',
  'colibri-cafetero',
  'gato-barista',
  'geisha-de-gala',
  'grano-asoleado',
  'grano-biche',
  'grano-buho',
  'grano-canela',
  'grano-dormilon',
  'grano-equilibrista',
  'grano-frances',
  'grano-vueltiao',
  'greca-locomotora',
  'moka-cohete',
  'olla-de-tinto',
  'prensa-submarina',
  'sifon-alquimista',
  'tabi-gigante',
  'tinto-espacial',
  'v60-lluvioso',
];

function transparentRows(): string[] {
  return Array.from({ length: 32 }, () => '.'.repeat(32));
}

test('parseGrid accepts a valid grid', () => {
  const rows = transparentRows();
  rows[0] = `K${'.'.repeat(31)}`;
  const grid = parseGrid({ palette: { K: '#2B1A12' }, rows });
  assert.deepEqual(grid, { palette: { K: '#2B1A12' }, rows });
});

test('parseGrid rejects input without palette and rows', () => {
  assert.throws(() => parseGrid({ rows: transparentRows() }), /"palette" y "rows"/);
  assert.throws(() => parseGrid(null), /"palette" y "rows"/);
});

test('parseGrid rejects a grid without 32 rows', () => {
  assert.throws(() => parseGrid({ palette: {}, rows: transparentRows().slice(1) }), /31 filas/);
});

test('parseGrid rejects a row with the wrong length', () => {
  const rows = transparentRows();
  rows[2] = '.'.repeat(31);
  assert.throws(() => parseGrid({ palette: {}, rows }), /fila 3/);
});

test('parseGrid rejects a character missing from the palette', () => {
  const rows = transparentRows();
  rows[5] = `Z${'.'.repeat(31)}`;
  assert.throws(() => parseGrid({ palette: { K: '#2B1A12' }, rows }), /carácter "Z"/);
});

test('parseGrid rejects a colour that is not #RRGGBB', () => {
  assert.throws(
    () => parseGrid({ palette: { K: '#2B1A1' }, rows: transparentRows() }),
    /carácter "K".*#RRGGBB/,
  );
});

test('renderGrid upscales without smoothing', async () => {
  const rows = Array.from({ length: 32 }, () => 'R'.repeat(16) + '.'.repeat(16));
  const webp = await renderGrid({ palette: { R: '#FF0000' }, rows }, 512);
  const metadata = await sharp(webp).metadata();
  assert.equal(metadata.format, 'webp');
  const { data, info } = await sharp(webp)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 512);
  assert.equal(info.height, 512);
  const pixel = (x: number, y: number): number[] => {
    const start = (y * info.width + x) * info.channels;
    return [...data.subarray(start, start + 4)];
  };
  assert.deepEqual(pixel(10, 10), [255, 0, 0, 255]);
  assert.equal(pixel(300, 10)[3], 0);
  assert.deepEqual(pixel(255, 10), [255, 0, 0, 255]);
  assert.equal(pixel(256, 10)[3], 0);
});

test('every source grid is valid', async () => {
  const files = (await readdir(SOURCE_DIR)).filter((file) => file.endsWith('.json')).sort();
  assert.deepEqual(
    files,
    CATALOG_SLUGS.map((slug) => `${slug}.json`),
  );
  for (const file of files) {
    const json: unknown = JSON.parse(await readFile(path.join(SOURCE_DIR, file), 'utf8'));
    assert.doesNotThrow(() => parseGrid(json), file);
  }
});
