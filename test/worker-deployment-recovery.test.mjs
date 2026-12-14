import test from 'node:test';
import assert from 'node:assert/strict';
import {rollbackTarget,restoreVersion} from '../scripts/worker-deployment-recovery.mjs';

test('rollback targets only the immediate healthy predecessor of the expected active revision', () => {
  const prior={id:'a'.repeat(36),version:'b'.repeat(36),source:'c'.repeat(40)};
  const active='d'.repeat(40);
  const old={id:prior.id,versions:[{version_id:prior.version,percentage:100}]};
  const current={id:'e'.repeat(36),versions:[{version_id:'f'.repeat(36),percentage:100}]};
  assert.equal(rollbackTarget(prior,[current,old],active,active),prior.version);
  assert.equal(rollbackTarget(prior,[current,old],prior.source,active),null);
  assert.equal(rollbackTarget(prior,[current,current,old],active,active),null);
  assert.equal(rollbackTarget(prior,[{...current,versions:[]},old],active,active),null);
});

test('a rollback refused for changed secrets is confirmed once with force; other failures are not retried', async () => {
  const target='b'.repeat(36);
  const refuse=status=>Object.assign(Error('deployment_api_'+status),{status});
  let calls=[];
  await restoreVersion(async (path,body)=>{calls.push(path);assert.deepEqual(body,{strategy:'percentage',versions:[{version_id:target,percentage:100}]});
    if(path==='/deployments')throw refuse(400);return {};},target);
  assert.deepEqual(calls,['/deployments','/deployments?force=true']);
  calls=[];
  await restoreVersion(async path=>{calls.push(path);return {};},target);
  assert.deepEqual(calls,['/deployments'],'no force when not needed');
  for(const status of [401,403,409,500]){
    calls=[];
    await assert.rejects(restoreVersion(async path=>{calls.push(path);throw refuse(status);},target),new RegExp('deployment_api_'+status));
    assert.deepEqual(calls,['/deployments'],String(status));
  }
  calls=[];
  await assert.rejects(restoreVersion(async path=>{calls.push(path);throw refuse(400);},target),/deployment_api_400/);
  assert.equal(calls.length,2,'force is tried at most once');
});
