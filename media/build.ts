import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseGrid, renderGrid } from './grids';

const SOURCE_DIR = path.join(__dirname, 'source');
const OUTPUT_DIR = path.join(__dirname, 'products');
const OUTPUT_SIZE = 512;
const VERSION = 'v1';

async function buildOne(file: string): Promise<string> {
  const slug = path.basename(file, '.json');
  try {
    const grid = parseGrid(JSON.parse(await readFile(path.join(SOURCE_DIR, file), 'utf8')));
    const output = path.join(OUTPUT_DIR, `${slug}.${VERSION}.webp`);
    await writeFile(output, await renderGrid(grid, OUTPUT_SIZE));
    return output;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${file}: ${reason}`);
  }
}

async function main(): Promise<void> {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const files = (await readdir(SOURCE_DIR))
    .filter((file) => file.endsWith('.json'))
    .sort((a, b) => a.localeCompare(b));
  for (const file of files) {
    const output = await buildOne(file);
    console.log(path.relative(process.cwd(), output));
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
