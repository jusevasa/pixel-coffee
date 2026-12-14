import { access, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DIST = 'backend/dist';
const ENTRY = `${DIST}/main.js`;
const ALIAS_SPECIFIER = /(?:require\(\s*|from\s+)["']@(?:test)?\//;

export function hasUnresolvedAlias(content) {
  return ALIAS_SPECIFIER.test(content);
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function collectScripts(directory, files) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) await collectScripts(full, files);
    else if (entry.name.endsWith('.js')) files.push(full);
  }
}

export async function findBuildProblems(root) {
  const problems = [];
  if (!(await exists(path.join(root, ENTRY)))) {
    problems.push(`${ENTRY}: missing`);
    return problems;
  }
  const files = [];
  await collectScripts(path.join(root, DIST), files);
  files.sort((a, b) => a.localeCompare(b));
  for (const file of files) {
    const content = await readFile(file, 'utf8');
    if (hasUnresolvedAlias(content)) {
      problems.push(`${path.relative(root, file).split(path.sep).join('/')}: unresolved-alias`);
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.resolve(import.meta.dirname, '..');
  const problems = await findBuildProblems(root);
  for (const line of problems) console.log(line);
  process.exit(problems.length > 0 ? 1 : 0);
}
