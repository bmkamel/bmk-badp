import assert from 'node:assert/strict';
import test from 'node:test';
import {coordination, motionOf, officePage, officeScript} from '../preview/office-page.mjs';

// Team conversation and movement come only from recorded activity rows and
// recorded statuses. Nothing is invented when there is no record.
const roles = [
  {id: 'product-owner', team: 'product', status: 'completed', profile: {handoff: 'unit-test-specialist'}, last: {state: 'done'}},
  {id: 'unit-test-specialist', team: 'quality', status: 'running', profile: {handoff: 'implementation-lead'}, last: {state: 'running'}},
  {id: 'quality-lead', team: 'quality', status: 'completed', profile: {handoff: 'company-director'}, last: {state: 'done'}},
  {id: 'browser-qa', team: 'quality', status: 'completed', profile: {handoff: 'quality-lead'}, last: {state: 'done'}},
  {id: 'localization-specialist', team: 'product', status: 'waiting', profile: {handoff: 'quality-lead'}, last: {state: 'needs_owner'}},
  {id: 'technical-writer', team: 'product', status: 'not_verified', profile: {handoff: 'quality-lead'}, last: null},
];
const feed = [
  {id: 3, role_id: 'unit-test-specialist', run_id: '7', phase: 'test', state: 'running', task: 'Task cards', started_at: 30},
  {id: 2, role_id: 'product-owner', run_id: '7', phase: 'plan', state: 'done', task: 'Task cards', summary: 'contract', started_at: 20},
  {id: 1, role_id: 'localization-specialist', run_id: '6', phase: 'qualify', state: 'needs_owner', summary: 'awaiting admission', started_at: 10},
  {id: 4, role_id: 'ghost-role', run_id: '7', phase: 'plan', state: 'done', started_at: 25},
];

test('conversation threads are the recorded activity of one run, in order, addressed by handoff', () => {
  const threads = coordination(feed, roles);
  assert.deepEqual(threads.map(t => t.run), ['7', '6']);
  assert.deepEqual(threads[0].messages.map(m => [m.from, m.to]), [['product-owner', 'unit-test-specialist'], ['unit-test-specialist', null]]);
  assert.deepEqual(threads[1].messages.map(m => [m.from, m.to]), [['localization-specialist', 'owner']]);
  assert.equal(threads[0].messages[0].text, 'Task cards — contract');
  assert.deepEqual(coordination([], roles), []);
  assert.ok(coordination(Array.from({length: 30}, (_, i) => ({...feed[0], id: i, run_id: String(i)})), roles).length <= 5);
});

test('movement follows recorded status only: to the owner, to a teammate, or out of the room', () => {
  const at = {'quality-lead': {x: 160, y: 92}, 'browser-qa': {x: 208, y: 92}, 'localization-specialist': {x: 112, y: 108}};
  assert.deepEqual(motionOf(roles[4], roles, at), {kind: 'owner', target: 'owner', dx: 24, dy: 41});
  assert.deepEqual(motionOf(roles[3], roles, at), {kind: 'visit', target: 'quality-lead', dx: -34, dy: 0});
  assert.deepEqual(motionOf(roles[0], roles, {'product-owner': {x: 160, y: 128}}), {kind: 'door', target: 'unit-test-specialist', dx: 0, dy: 34});
  assert.equal(motionOf(roles[1], roles, at), null);
  assert.equal(motionOf(roles[5], roles, at), null);
});

test('the office shows the team conversation and moves only when motion is allowed', () => {
  for (const lang of ['en', 'ar']) {
    const html = officePage(lang);
    assert.match(html, /id="team-talk"/);
    assert.ok(html.includes(lang === 'ar' ? 'حديث الفريق' : 'Team conversation'));
    assert.match(html, /prefers-reduced-motion:no-preference\)\{[^}]*\.walk-/);
  }
  assert.match(officeScript, /function coordination/);
  assert.match(officeScript, /function motionOf/);
  assert.match(officeScript, /'--dx'/);
  assert.match(officeScript, /action:'inspect'/);
});
