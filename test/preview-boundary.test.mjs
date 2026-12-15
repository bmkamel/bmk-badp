import test from 'node:test';import assert from 'node:assert/strict';import worker from '../preview/worker.mjs';test('anonymous landing contains no admin links',async()=>{for(const q of ['', '?lang=ar']){const r=await worker.fetch(new Request('https://example.com/'+q));assert.equal(r.status,200);assert.doesNotMatch(await r.text(),/github\.com|Workflow runs|Development tasks|عمليات التشغيل|مهام التطوير/);}});test('private routes deny anonymous and forged headers',async()=>{for(const p of ['/dashboard','/dashboard/tasks','/api/tasks','/api/chat','/api/engineering','/dashboard/chat.js','/api/development/validation']){const r=await worker.fetch(new Request('https://example.com'+p,{headers:{'CF-Access-Authenticated-User-Email':'fake@example.com'}}));assert.equal(r.status,401);}});test('public health is minimal',async()=>{const r=await worker.fetch(new Request('https://example.com/api/health'));assert.deepEqual(await r.json(),{status:'ok',version:'r1-engineering-queue-1'});});
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

test('the exact Cloudflare upload module list can load the Worker in isolation', () => {
  const root=fileURLToPath(new URL('../',import.meta.url));
  const workflow=readFileSync(join(root,'.github/workflows/preview-deploy.yml'),'utf8');
  assert.match(workflow,/for module in \$\(node scripts\/generate-upload-manifest\.mjs\); do/,
    'preview-deploy must consume the generated upload manifest');
  const modules=execFileSync(process.execPath,['scripts/generate-upload-manifest.mjs'],{cwd:root,encoding:'utf8'})
    .split('\n').map(line=>line.trim()).filter(Boolean);
  assert.ok(modules.includes('preview/worker.mjs'),'generated manifest must include the Worker entry');
  const dir=mkdtempSync(join(tmpdir(),'badp-worker-upload-'));
  try {
    for(const path of modules){mkdirSync(join(dir,dirname(path)),{recursive:true});cpSync(join(root,path),join(dir,path));}
    execFileSync(process.execPath,['--input-type=module','-e','await import("./preview/worker.mjs")'],{cwd:dir,stdio:'pipe'});
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
