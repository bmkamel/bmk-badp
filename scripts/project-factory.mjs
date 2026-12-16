#!/usr/bin/env node
// CLI: owner goal -> dry-run plan (default) or local scaffold write (--write).
// Never creates a repository, never calls the network, never spends quota.
// Usage:
//   node scripts/project-factory.mjs --name "My App" --goal "Track inventory for a small shop with login and search"
//   node scripts/project-factory.mjs --name "My App" --goal "..." --write --out ./my-app
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { planProject } from '../src/project-factory/index.mjs';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--write') args.write = true;
  else if (a.startsWith('--')) args[a.slice(2)] = process.argv[++i];
}
if (!args.goal) {
  console.error('Required: --goal "<what to build>" [--name "<project name>"] [--write --out <dir>]');
  process.exit(2);
}
const plan = planProject({ name: args.name, goal: args.goal, owner: args.owner });
const summary = {
  slug: plan.spec.slug, features: plan.spec.features.map(f => f.id),
  files: plan.files, contracts: plan.contracts.length,
  acceptanceOk: plan.acceptance.ok, repoCreation: plan.repoCreation,
  preview: plan.preview.mode,
};
if (!args.write) {
  console.log(JSON.stringify({ mode: 'dry-run', ...summary }, null, 2));
  process.exit(plan.acceptance.ok ? 0 : 1);
}
const out = resolve(args.out ?? plan.spec.slug);
for (const [path, content] of Object.entries(plan.scaffold)) {
  const dest = join(out, path);
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, content);
}
console.log(JSON.stringify({ mode: 'written', out, ...summary }, null, 2));
