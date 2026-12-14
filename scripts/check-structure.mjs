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
const TEST_SUFFIXES = ['.spec.ts', '.int-spec.ts', '.test.ts', '.e2e.ts'];
const SOURCE_EXTENSIONS = ['.ts', '.vue'];
const SPECIFIER = /\b(?:from|import)[\s(]*['"]([^'"\n]*)['"]/g;
const EXPORTED_CLASS = /^export\s+(?:abstract\s+)?class\s/;
const SWITCH = /\bswitch\s*\(/;
const STORE_ACCESS = /\bstore\./;
const UI_FOLDER = 'frontend/src/components/ui/';
const USE_CASE_SUFFIX = '.use-case.ts';
const USE_CASE_FOLDER = '/application/use-cases/';
const CLASS_HEADER = /^export\s+(?:abstract\s+)?class\s[^{]*/m;
const CONSTRUCTOR = /constructor\s*\([^{]*/g;
const USE_CASE_TYPE = /:\s*\w*UseCase\b/;

function inside(file, roots) {
  return roots.some((root) => file.startsWith(`${root}/`));
}

function isExcluded(file) {
  return file.split('/').some((part) => EXCLUDED.has(part));
}

function hasExtension(file, extensions) {
  return extensions.some((extension) => file.endsWith(extension));
}

function specifiers(content) {
  return [...content.matchAll(SPECIFIER)].map((match) => match[1]);
}

function exportedClasses(content) {
  return content.split('\n').filter((line) => EXPORTED_CLASS.test(line.trimStart())).length;
}

function implementsPort(content) {
  const header = CLASS_HEADER.exec(content);
  if (!header) return false;
  const clause = header[0].split(/\bimplements\b/)[1];
  if (clause === undefined) return false;
  return clause
    .split(/[\s,]+/)
    .some((token) => token.split('<')[0].endsWith('Port') && token.length > 'Port'.length);
}

function storeInTemplate(content) {
  const start = content.indexOf('<template');
  const end = content.lastIndexOf('</template>');
  if (start === -1 || end < start) return false;
  return STORE_ACCESS.test(content.slice(start, end));
}

function injectsUseCase(content) {
  return [...content.matchAll(CONSTRUCTOR)].some((match) => USE_CASE_TYPE.test(match[0]));
}

export function checkFile(file, content) {
  if (isExcluded(file)) return [];
  const failures = [];
  const inSrc = inside(file, SRC_ROOTS);
  const isSource = hasExtension(file, SOURCE_EXTENSIONS);
  if (inSrc && hasExtension(file, TEST_SUFFIXES)) failures.push('tests-in-src');
  if (inside(file, IMPORT_ROOTS) && isSource) {
    const found = specifiers(content);
    if (found.some((value) => value === '..' || value.startsWith('../'))) {
      failures.push('relative-parent-import');
    }
    if (found.some((value) => value.startsWith('./') && value.slice(2).includes('/'))) {
      failures.push('relative-subfolder-import');
    }
    if (file.startsWith('backend/src/') && found.some((value) => value.startsWith('@test/'))) {
      failures.push('test-alias-in-src');
    } else if (
      file.startsWith('frontend/src/') &&
      found.some((value) => value.startsWith('@tests/'))
    ) {
      failures.push('test-alias-in-src');
    }
  }
  if (inSrc && file.endsWith('.ts') && !file.startsWith(UI_FOLDER)) {
    if (exportedClasses(content) > 1) failures.push('one-class-per-file');
  }
  if (inSrc && isSource && SWITCH.test(content)) failures.push('no-switch');
  if (file.startsWith('frontend/src/') && file.endsWith('.vue') && storeInTemplate(content)) {
    failures.push('store-in-template');
  }
  if (file.startsWith('backend/src/') && file.endsWith(USE_CASE_SUFFIX)) {
    if (!file.includes(USE_CASE_FOLDER) || !implementsPort(content)) {
      failures.push('use-case-location');
    }
  }
  if (file.startsWith('backend/src/') && file.endsWith('.ts') && injectsUseCase(content)) {
    failures.push('use-case-injection');
  }
  return failures;
}

async function collectFiles(root, directory, files) {
  const entries = await readdir(path.join(root, directory), { withFileTypes: true });
  for (const entry of entries) {
    if (EXCLUDED.has(entry.name) || entry.isSymbolicLink()) continue;
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await collectFiles(root, relative, files);
    else if (hasExtension(entry.name, SOURCE_EXTENSIONS)) files.push(relative);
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
  for (const file of files) {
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
