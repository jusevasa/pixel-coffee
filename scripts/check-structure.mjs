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
const TEMPLATE_START = /^<template[\s>]/m;
const STORE_CALL = /\buse(?:App)?Store\(/;
const STORE_BINDING = /(?:const|let|var)\s+([\w$]+)\s*=\s*use(?:App)?Store\(/g;
const STORE_DESTRUCTURING = /(?:const|let|var)\s*\{([^}]*)\}\s*=\s*use(?:App)?Store\(/g;
const UI_FOLDER = 'frontend/src/components/ui/';
const USE_CASE_SUFFIX = '.use-case.ts';
const USE_CASE_FOLDER = '/application/use-cases/';
const CLASS_HEADER = /^export\s+(?:abstract\s+)?class\s[^{]*/m;
const CONSTRUCTOR = /constructor\s*\([^{]*/g;
const USE_CASE_TYPE = /:\s*\w*UseCase\b/;
export const STRUCTURED_ROOTS = [
  'backend/src/shared/',
  'backend/src/modules/catalog/',
  'backend/src/modules/payments/',
  'backend/src/modules/checkout/',
];
const UNSTRUCTURED_PREFIXES = ['backend/src/shared/http/'];
const SUFFIX_FOLDERS = [
  ['ports', '.port.ts'],
  ['use-cases', '.use-case.ts'],
  ['commands', '.command.ts'],
  ['queries', '.query.ts'],
  ['dtos', '.dto.ts'],
  ['entities', '.entity.ts'],
  ['enums', '.enum.ts'],
  ['constants', '.constants.ts'],
  ['interfaces', '.interface.ts'],
  ['types', '.types.ts'],
  ['maps', '.map.ts'],
  ['mappers', '.mapper.ts'],
  ['controllers', '.controller.ts'],
  ['pipes', '.pipe.ts'],
  ['decorators', '.decorator.ts'],
];
const PORT_EXPORT = /^export\s+(?!abstract\s+class\b|type\s)/m;
const QUERY_IMPORT = '/application/queries/';
const WRITE_IMPORTS = ['/ports/out/repositories/'];
const UNIT_OF_WORK_IMPORT = 'unit-of-work.port';
const INBOUND_PORT_IMPORT = '/application/ports/in/';
const READER_FOLDER = '/infrastructure/readers/';
const WRITE_CALL = /\.(save|insert|update|delete|upsert|increment|decrement|remove)\(/;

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

function destructuredNames(list) {
  return list
    .split(',')
    .map((part) => part.split(':').at(-1).split('=')[0].trim())
    .filter((name) => /^[\w$]+$/.test(name));
}

function boundStoreNames(content) {
  const direct = [...content.matchAll(STORE_BINDING)].map((match) => match[1]);
  const unpacked = [...content.matchAll(STORE_DESTRUCTURING)].flatMap((match) =>
    destructuredNames(match[1]),
  );
  return [...direct, ...unpacked];
}

function usesName(region, name) {
  const escaped = name.replaceAll('$', '\\$');
  return new RegExp(`(?:\\b|(?<=\\$))${escaped}(?:\\.|\\?\\.|\\[|\\()`).test(region);
}

function storeInTemplate(content) {
  const start = content.search(TEMPLATE_START);
  const end = content.lastIndexOf('</template>');
  if (start === -1 || end < start) return false;
  const region = content.slice(start, end);
  if (STORE_ACCESS.test(region) || STORE_CALL.test(region)) return true;
  return boundStoreNames(content).some((name) => usesName(region, name));
}

function injectsUseCase(content) {
  return [...content.matchAll(CONSTRUCTOR)].some((match) => USE_CASE_TYPE.test(match[0]));
}

function isStructured(file, structuredRoots) {
  if (UNSTRUCTURED_PREFIXES.some((prefix) => file.startsWith(prefix))) return false;
  return structuredRoots.some((root) => file.startsWith(root));
}

function folderSegments(file) {
  return file.split('/').slice(0, -1);
}

function misplacedBySuffix(file) {
  const segments = folderSegments(file);
  const name = file.split('/').at(-1);
  return SUFFIX_FOLDERS.some(
    ([folder, suffix]) => segments.includes(folder) !== name.endsWith(suffix),
  );
}

function badPortShape(file, content) {
  if (!folderSegments(file).includes('ports')) return false;
  return content.includes('Symbol(') || PORT_EXPORT.test(content);
}

function impureDomain(file, content) {
  if (!folderSegments(file).includes('domain')) return false;
  return specifiers(content).some(
    (value) => value.startsWith('@nestjs/') || value === 'typeorm' || value.startsWith('typeorm/'),
  );
}

function queryWrites(file, content) {
  if (!file.includes(USE_CASE_FOLDER)) return false;
  const found = specifiers(content);
  if (!found.some((value) => value.includes(QUERY_IMPORT))) return false;
  const ownPort = `${INBOUND_PORT_IMPORT}${file.split('/').pop().replace('.use-case.ts', '.port')}`;
  return found.some(
    (value) =>
      WRITE_IMPORTS.some((write) => value.includes(write)) ||
      value.endsWith(UNIT_OF_WORK_IMPORT) ||
      (value.includes(INBOUND_PORT_IMPORT) && !value.endsWith(ownPort)),
  );
}

function readerWrites(file, content) {
  return file.includes(READER_FOLDER) && WRITE_CALL.test(content);
}

function structureFailures(file, content) {
  const failures = [];
  if (misplacedBySuffix(file)) failures.push('suffix-folder');
  if (badPortShape(file, content)) failures.push('port-shape');
  if (impureDomain(file, content)) failures.push('domain-purity');
  if (queryWrites(file, content)) failures.push('query-writes');
  if (readerWrites(file, content)) failures.push('reader-writes');
  return failures;
}

export function checkFile(file, content, structuredRoots = STRUCTURED_ROOTS) {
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
  if (file.endsWith('.ts') && isStructured(file, structuredRoots)) {
    failures.push(...structureFailures(file, content));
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
