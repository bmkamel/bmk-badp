#!/usr/bin/env node
// Usage: node scripts/generate-upload-manifest.mjs [--check] [--brace]
// Default: print required upload modules, one per line (preview-deploy consumes this).
// --check: compare against the brace list in preview-deploy.yml; exit 1 with exact fix on drift.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {collectUploadModules, manifestDrift, braceListLine} from '../src/upload-manifest.mjs';

const root = process.cwd();
const required = collectUploadModules(root);
if (process.argv.includes('--brace')) { console.log(braceListLine(required)); process.exit(0); }
if (process.argv.includes('--check')) {
  const wf = readFileSync(join(root, '.github/workflows/preview-deploy.yml'), 'utf8');
  const m = /for module in preview\/\*\.mjs src\/\{([^}]+)\}\.mjs; do/.exec(wf);
  if (!m) { console.log('No brace list found; workflow already generator-driven.'); process.exit(0); }
  const declared = [...required.filter(x => x.startsWith('preview/')),
    ...m[1].split(',').map(n => `src/${n}.mjs`)];
  const drift = manifestDrift(required, declared);
  if (!drift.ok) {
    console.error(`Upload manifest drift. Missing: ${drift.missing.join(', ')}`);
    console.error(`Exact fix line:\n${braceListLine(required)}`);
    process.exit(1);
  }
  console.log('Upload manifest in sync with import graph.');
  process.exit(0);
}
console.log(required.join('\n'));
