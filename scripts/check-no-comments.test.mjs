import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { findComments } from './check-no-comments.mjs';

let dir;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'nocomments-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function scan(files) {
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(dir, name);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content);
  }
  const found = await findComments([dir]);
  return found.map((f) => ({ file: path.relative(dir, f.file), line: f.line }));
}

test('detects line and block comments in ts', async () => {
  const found = await scan({ 'a.ts': 'const a = 1 // x\n/* y */\n' });
  assert.deepEqual(found, [
    { file: 'a.ts', line: 1 },
    { file: 'a.ts', line: 2 },
  ]);
});

test('ignores slashes inside strings and urls', async () => {
  const found = await scan({ 'a.ts': "const u = 'https://x.co'\n" });
  assert.deepEqual(found, []);
});

test('detects html comments in vue templates', async () => {
  const found = await scan({ 'a.vue': '<template><!-- z --></template>\n' });
  assert.deepEqual(found, [{ file: 'a.vue', line: 1 }]);
});

test('detects comments in vue script and style blocks', async () => {
  const found = await scan({
    'a.vue':
      '<template><p>hi</p></template>\n<script setup lang="ts">\nconst a = 1\n// c\n</script>\n<style>\n.a { color: red; }\n/* s */\n</style>\n',
  });
  assert.deepEqual(found, [
    { file: 'a.vue', line: 4 },
    { file: 'a.vue', line: 8 },
  ]);
});

test('detects shell comments but not the shebang', async () => {
  const found = await scan({ 'a.sh': '#!/bin/sh\n# c\n' });
  assert.deepEqual(found, [{ file: 'a.sh', line: 2 }]);
});

test('detects css block comments', async () => {
  const found = await scan({ 'a.css': 'a { color: red; }\n/* c */\n' });
  assert.deepEqual(found, [{ file: 'a.css', line: 2 }]);
});

test('detects full-line comments in python and yaml', async () => {
  const found = await scan({
    'a.py': '# x\nprint(1)\n',
    'a.yaml': "color: '#F4EFE6'\n",
  });
  assert.deepEqual(found, [{ file: 'a.py', line: 1 }]);
});

test('skips excluded folders', async () => {
  const found = await scan({
    'node_modules/a.ts': '// c\n',
    'dist/a.ts': '// c\n',
    'coverage/a.ts': '// c\n',
    '.superpowers/a.ts': '// c\n',
    '.git/a.ts': '// c\n',
  });
  assert.deepEqual(found, []);
});

test('ignores comment markers inside template literals and detects the real one', async () => {
  const found = await scan({
    'a.ts':
      'const a = `x ${ 1 / 2 } // not ${ `y // no` }`\nconst b = `// plain`\nconst c = 1 // real\n',
  });
  assert.deepEqual(found, [{ file: 'a.ts', line: 3 }]);
});

test('ignores comment markers inside regex literals', async () => {
  const found = await scan({
    'a.ts':
      'const r = /a\\/\\/b/g\nconst s = x.replace(/\\/\\*/, "")\nif (ok) return /\\/\\//.test(y)\n',
  });
  assert.deepEqual(found, []);
});

test('treats slash after a keyword-named property as division', async () => {
  const found = await scan({
    'a.ts':
      'const a = 1\nconst b = 2\nconst c = 3\nconst t = x.number / 100 // real\nconst u = y?.type / 2 /* real */\n',
  });
  assert.deepEqual(found, [
    { file: 'a.ts', line: 4 },
    { file: 'a.ts', line: 5 },
  ]);
});

test('detects comments in js, cjs and yml files with correct lines', async () => {
  const found = await scan({
    'a.js': 'const a = 1\n\n// c\n',
    'b.cjs': '/* c\nmore */\n',
    'c.yml': 'a: 1\n  # c\n',
  });
  assert.deepEqual(found, [
    { file: 'a.js', line: 3 },
    { file: 'b.cjs', line: 1 },
    { file: 'c.yml', line: 2 },
  ]);
});

test('cli prints file:line and exits 1 when comments exist, 0 otherwise', async () => {
  await mkdir(path.join(dir, 'clean'));
  await mkdir(path.join(dir, 'dirty'));
  await writeFile(path.join(dir, 'clean', 'a.ts'), 'const a = 1\n');
  await writeFile(path.join(dir, 'dirty', 'a.ts'), 'const a = 1\n// c\n');
  const script = path.join(import.meta.dirname, 'check-no-comments.mjs');
  const ok = spawnSync(process.execPath, [script, path.join(dir, 'clean')], { encoding: 'utf8' });
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, '');
  const bad = spawnSync(process.execPath, [script, path.join(dir, 'dirty')], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /dirty\/a\.ts:2\n$/);
});

test('flags HTML comments in .html files', async () => {
  const found = await scan({
    'index.html': '<!doctype html>\n<html>\n<!-- x -->\n</html>\n',
    'clean/index.html': '<!doctype html>\n<html></html>\n',
  });
  assert.deepEqual(found, [{ file: 'index.html', line: 3 }]);
});

test('skips Playwright output folders', async () => {
  const found = await scan({
    'test-results/a.ts': '// c\n',
    'playwright-report/a.ts': '// c\n',
  });
  assert.deepEqual(found, []);
});
