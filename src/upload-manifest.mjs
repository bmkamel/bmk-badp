// Generates the Cloudflare upload module list from the real import graph,
// replacing the hand-maintained brace list that drifted (PR #313).
import {readFileSync, existsSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';

const IMPORT_RE = /(?:import|export)[^'"]*?from\s*['"](\.[^'"]+)['"]|import\s*\(\s*['"](\.[^'"]+)['"]\s*\)|import\s+['"](\.[^'"]+)['"]/g;

export function parseRelativeImports(source) {
  const out = [];
  for (const m of String(source).matchAll(IMPORT_RE)) out.push(m[1] || m[2] || m[3]);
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
