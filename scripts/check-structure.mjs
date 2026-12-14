import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const EXCLUDED = new Set(['node_modules', 'dist', 'coverage']);
const SRC_ROOTS = ['backend/src', 'frontend/src'];
const IMPORT_ROOTS = [
  'backend/src',
  'backend/test',
  'backend/scripts',
  'frontend/src',
  'frontend/tests',
];
const TEST_SUFFIX = /\.(spec|int-spec|test|e2e)\.ts$/;
const SOURCE_EXTENSION = /\.(ts|vue)$/;
const PARENT_IMPORT = /(?:from\s+|import\s*\(\s*)['"]\.\.\//;
const SUBFOLDER_IMPORT = /(?:from\s+|import\s*\(\s*)['"]\.\/[^'"/]+\//;
const EXPORTED_CLASS = /^\s*export\s+(?:abstract\s+)?class\s/gm;
const SWITCH = /\bswitch\s*\(/;
const UI_FOLDER = 'frontend/src/components/ui/';

function inside(file, roots) {
  return roots.some((root) => file.startsWith(`${root}/`));
}

function isExcluded(file) {
  return file.split('/').some((part) => EXCLUDED.has(part));
}

export function checkFile(file, content) {
  if (isExcluded(file)) return [];
  const failures = [];
  const inSrc = inside(file, SRC_ROOTS);
  const isSource = SOURCE_EXTENSION.test(file);
  if (inSrc && TEST_SUFFIX.test(file)) failures.push('tests-in-src');
  if (inside(file, IMPORT_ROOTS) && isSource) {
    if (PARENT_IMPORT.test(content)) failures.push('relative-parent-import');
    if (SUBFOLDER_IMPORT.test(content)) failures.push('relative-subfolder-import');
  }
  if (inSrc && file.endsWith('.ts') && !file.startsWith(UI_FOLDER)) {
    if ((content.match(EXPORTED_CLASS) ?? []).length > 1) failures.push('one-class-per-file');
  }
  if (inSrc && isSource && SWITCH.test(content)) failures.push('no-switch');
  return failures;
}

async function collectFiles(root, directory, files) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true });
  for (const entry of entries) {
    if (EXCLUDED.has(entry.name)) continue;
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await collectFiles(root, relative, files);
    else files.push(relative);
  }
}

export async function findViolations(root) {
  const files = [];
  for (const directory of IMPORT_ROOTS) {
    await collectFiles(root, directory, files).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
  files.sort((a, b) => a.localeCompare(b));
  const violations = [];
  for (const file of [...new Set(files)]) {
    const content = await readFile(path.join(root, file), 'utf8');
    for (const rule of checkFile(file, content)) violations.push(`${file}: ${rule}`);
  }
  return violations;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.resolve(import.meta.dirname, '..');
  const violations = await findViolations(root);
  for (const line of violations) console.log(line);
  process.exit(violations.length > 0 ? 1 : 0);
}
