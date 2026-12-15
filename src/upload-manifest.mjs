// Generates the Cloudflare upload module list from the real import graph,
// replacing the hand-maintained brace list that drifted (PR #313).
import {readFileSync, existsSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';

const IMPORT_RE = /(?:import|export)[^'"]*?from\s*['"](\.[^'"]+)['"]|import\s*\(\s*['"](\.[^'"]+)['"]\s*\)|import\s+['"](\.[^'"]+)['"]/g;

// Blank string/template/comment contents so import-shaped text embedded in
// data (e.g. the generated project index snapshot) is not read as imports.
// Import specifiers themselves are kept.
function blankNonCode(source) {
  const s = String(source); let out = ''; let i = 0;
  while (i < s.length) {
    const c = s[i], next = s[i + 1];
    if (c === '/' && next === '/') { while (i < s.length && s[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && next === '*') { out += '  '; i += 2; while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) { out += s[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i += 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < s.length && s[j] !== c) { if (s[j] === '\\') j++; j++; }
      const before = out.slice(-40);
      const isSpecifier = c !== '`' && /(?:\bfrom|\bimport)\s*\(?\s*$/.test(before);
      out += isSpecifier ? s.slice(i, j + 1) : c + ' '.repeat(Math.max(0, j - i - 1)) + c;
      i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}

export function parseRelativeImports(source) {
  const out = [];
  for (const m of blankNonCode(source).matchAll(IMPORT_RE)) out.push(m[1] || m[2] || m[3]);
  return out;
}

// Pure graph walk; readFile(relPath)->source|null injected for tests.
export function collectModuleGraph(entry, readFile) {
  const seen = new Set(); const queue = [normalize(entry)];
  while (queue.length) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    const source = readFile(rel);
    if (source == null) throw new Error(`upload-manifest: missing module ${rel}`);
    seen.add(rel);
    for (const spec of parseRelativeImports(source)) {
      queue.push(normalize(join(dirname(rel), spec)));
    }
  }
  return [...seen].sort();
}

export function collectUploadModules(root, entry = 'preview/worker.mjs') {
  return collectModuleGraph(entry, rel => {
    const abs = join(root, rel);
    return existsSync(abs) ? readFileSync(abs, 'utf8') : null;
  });
}

export function manifestDrift(required, declared) {
  const d = new Set(declared);
  const missing = required.filter(m => !d.has(m));
  const extra = declared.filter(m => !required.includes(m));
  return {missing, extra, ok: missing.length === 0};
}

export function braceListLine(modules) {
  const src = modules.filter(m => m.startsWith('src/')).map(m => m.slice(4, -4));
  return `for module in preview/*.mjs src/{${src.join(',')}}.mjs; do`;
}
