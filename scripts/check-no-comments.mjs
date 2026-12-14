import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const EXCLUDED = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.superpowers',
  '.git',
  'test-results',
  'playwright-report',
]);
const SCRIPT_EXTENSIONS = new Set(['.ts', '.js', '.mjs', '.cjs']);
const HASH_EXTENSIONS = new Set(['.sh', '.py', '.yaml', '.yml']);
const EXTENSIONS = new Set([...SCRIPT_EXTENSIONS, ...HASH_EXTENSIONS, '.vue', '.html', '.css']);

const REGEX_PRECEDERS = new Set([
  ts.SyntaxKind.Identifier,
  ts.SyntaxKind.NumericLiteral,
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.RegularExpressionLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.CloseParenToken,
  ts.SyntaxKind.CloseBracketToken,
  ts.SyntaxKind.CloseBraceToken,
  ts.SyntaxKind.PlusPlusToken,
  ts.SyntaxKind.MinusMinusToken,
  ts.SyntaxKind.ThisKeyword,
  ts.SyntaxKind.SuperKeyword,
  ts.SyntaxKind.TrueKeyword,
  ts.SyntaxKind.FalseKeyword,
  ts.SyntaxKind.NullKeyword,
]);

const REGEX_KEYWORDS = new Set([
  ts.SyntaxKind.ReturnKeyword,
  ts.SyntaxKind.TypeOfKeyword,
  ts.SyntaxKind.CaseKeyword,
  ts.SyntaxKind.DeleteKeyword,
  ts.SyntaxKind.VoidKeyword,
  ts.SyntaxKind.ThrowKeyword,
  ts.SyntaxKind.InKeyword,
  ts.SyntaxKind.OfKeyword,
  ts.SyntaxKind.InstanceOfKeyword,
  ts.SyntaxKind.NewKeyword,
  ts.SyntaxKind.ElseKeyword,
  ts.SyntaxKind.DoKeyword,
  ts.SyntaxKind.YieldKeyword,
  ts.SyntaxKind.AwaitKeyword,
  ts.SyntaxKind.ExtendsKeyword,
  ts.SyntaxKind.DefaultKeyword,
]);

function endsExpression(kind, afterMember) {
  if (REGEX_PRECEDERS.has(kind)) return true;
  if (kind < ts.SyntaxKind.FirstKeyword || kind > ts.SyntaxKind.LastKeyword) return false;
  return afterMember || !REGEX_KEYWORDS.has(kind);
}

function lineAt(text, position) {
  let line = 1;
  for (let i = 0; i < position; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function scriptComments(text, lineOffset = 0) {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    ts.LanguageVariant.Standard,
    text,
  );
  const found = [];
  const stack = [];
  let previous = ts.SyntaxKind.Unknown;
  let previousAfterMember = false;
  let beforePrevious = ts.SyntaxKind.Unknown;
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (
      token === ts.SyntaxKind.SingleLineCommentTrivia ||
      token === ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      found.push(lineAt(text, scanner.getTokenStart()) + lineOffset);
      continue;
    }
    if (token === ts.SyntaxKind.NewLineTrivia || token === ts.SyntaxKind.WhitespaceTrivia) continue;
    let current = token;
    if (token === ts.SyntaxKind.TemplateHead) {
      stack.push('template');
    } else if (token === ts.SyntaxKind.OpenBraceToken) {
      stack.push('brace');
    } else if (token === ts.SyntaxKind.CloseBraceToken) {
      if (stack.pop() === 'template') {
        current = scanner.reScanTemplateToken(false);
        if (current === ts.SyntaxKind.TemplateMiddle) stack.push('template');
      }
    } else if (
      (token === ts.SyntaxKind.SlashToken || token === ts.SyntaxKind.SlashEqualsToken) &&
      !endsExpression(previous, previousAfterMember)
    ) {
      current = scanner.reScanSlashToken();
    }
    beforePrevious = previous;
    previous = current;
    previousAfterMember =
      beforePrevious === ts.SyntaxKind.DotToken ||
      beforePrevious === ts.SyntaxKind.QuestionDotToken;
  }
  return found;
}

function vueComments(text) {
  const lines = [];
  const blocks = /<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/g;
  let template = text;
  for (const match of text.matchAll(blocks)) {
    const contentStart = match.index + match[0].indexOf('>') + 1;
    const offset = lineAt(text, contentStart) - 1;
    if (match[1] === 'script') {
      lines.push(...scriptComments(match[2], offset));
    } else {
      lines.push(...cssComments(match[2], offset));
    }
    template =
      template.slice(0, match.index) +
      text.slice(match.index, match.index + match[0].length).replace(/[^\n]/g, ' ') +
      template.slice(match.index + match[0].length);
  }
  for (const match of template.matchAll(/<!--/g)) {
    lines.push(lineAt(template, match.index));
  }
  return lines;
}

function cssComments(text, lineOffset = 0) {
  return [...text.matchAll(/\/\*/g)].map((match) => lineAt(text, match.index) + lineOffset);
}

function hashComments(text) {
  const lines = [];
  text.split('\n').forEach((content, index) => {
    const trimmed = content.trimStart();
    if (!trimmed.startsWith('#')) return;
    if (index === 0 && trimmed.startsWith('#!')) return;
    lines.push(index + 1);
  });
  return lines;
}

function commentLines(extension, text) {
  if (SCRIPT_EXTENSIONS.has(extension)) return scriptComments(text);
  if (extension === '.vue' || extension === '.html') return vueComments(text);
  if (extension === '.css') return cssComments(text);
  return hashComments(text);
}

async function collectFiles(target, files) {
  const info = await stat(target);
  if (info.isDirectory()) {
    const entries = await readdir(target, { withFileTypes: true });
    for (const entry of entries) {
      if (EXCLUDED.has(entry.name)) continue;
      await collectFiles(path.join(target, entry.name), files);
    }
  } else if (EXTENSIONS.has(path.extname(target))) {
    files.push(target);
  }
}

export async function findComments(paths) {
  const files = [];
  for (const target of paths) await collectFiles(target, files);
  files.sort((a, b) => a.localeCompare(b));
  const results = [];
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    for (const line of commentLines(path.extname(file), text)) {
      results.push({ file, line });
    }
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const found = await findComments(process.argv.length > 2 ? process.argv.slice(2) : ['.']);
  for (const { file, line } of found) console.log(`${path.relative(process.cwd(), file)}:${line}`);
  process.exit(found.length > 0 ? 1 : 0);
}
