import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { findBuildProblems, hasUnresolvedAlias } from './check-build.mjs';

const unresolved = [
  ['double-quoted require', 'const a = require("@/config/app-config");'],
  ['single-quoted require', "const a = require('@/config/app-config');"],
  ['test alias require', 'const a = require("@test/support/x");'],
  ['single-quoted test alias', "const a = require('@test/support/x');"],
  ['from specifier', 'import { a } from "@/config/app-config";'],
  ['single-quoted from', "import { a } from '@test/support/x';"],
  ['spaced require', 'const a = require( "@/x");'],
];

for (const [name, content] of unresolved) {
  test(`flags ${name}`, () => {
    assert.equal(hasUnresolvedAlias(content), true);
  });
}

const resolved = [
  ['relative require', 'const a = require("./config/app-config");'],
  ['scoped package', 'const a = require("@nestjs/common");'],
  ['plain text', 'const label = "@/not an import";'],
];

for (const [name, content] of resolved) {
  test(`allows ${name}`, () => {
    assert.equal(hasUnresolvedAlias(content), false);
  });
}

async function withDist(files, run) {
  const root = await mkdtemp(path.join(tmpdir(), 'check-build-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      const full = path.join(root, 'backend/dist', name);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, content);
    }
    return await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('reports a missing entry point', async () => {
  const problems = await withDist({ 'other.js': '' }, findBuildProblems);
  assert.deepEqual(problems, ['backend/dist/main.js: missing']);
});

test('reports a missing dist folder', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'check-build-'));
  try {
    assert.deepEqual(await findBuildProblems(root), ['backend/dist/main.js: missing']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('accepts a resolved build', async () => {
  const problems = await withDist(
    { 'main.js': 'require("./app");', 'app/a.js': 'require("../b");' },
    findBuildProblems,
  );
  assert.deepEqual(problems, []);
});

test('reports an unresolved alias in a nested file', async () => {
  const problems = await withDist(
    { 'main.js': 'require("./app");', 'app/a.js': 'require("@/config/app-config");' },
    findBuildProblems,
  );
  assert.deepEqual(problems, ['backend/dist/app/a.js: unresolved-alias']);
});

test('ignores files that are not scripts', async () => {
  const problems = await withDist(
    { 'main.js': '', 'main.js.map': 'require("@/x")' },
    findBuildProblems,
  );
  assert.deepEqual(problems, []);
});
