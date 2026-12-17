import test from 'node:test';import assert from 'node:assert/strict';
import {isSubstantiveCandidate,substantiveAdditions} from '../src/substance-gate.mjs';

test('marker-only / comment-only candidates are insubstantial',()=>{
 // A JS comment carrying the marker (the exact no-op the reviewer rejected).
 assert.equal(isSubstantiveCandidate([{path:'preview/x.mjs',find:'const a=1;',replace:'const a=1;\n// data-badp-maintenance="aria-live"'}]),false);
 // An HTML comment marker.
 assert.equal(isSubstantiveCandidate([{path:'public/x.html',find:'<div></div>',replace:'<!-- data-badp-maintenance="loading-state" -->\n<div></div>'}]),false);
 // A bare marker attribute added with no real element/behaviour.
 assert.equal(isSubstantiveCandidate([{path:'public/x.html',find:'<div>',replace:'<div data-badp-maintenance="contrast">'}]),false);
});

test('a real functional implementation is substantive (marker may ride along)',()=>{
 // A genuine aria-live region that also carries the base-absent marker.
 assert.equal(isSubstantiveCandidate([{path:'public/x.html',find:'<div id="s"></div>',
  replace:'<div id="s" role="status" aria-live="polite" data-badp-maintenance="aria-live">Loading… / جارٍ التحميل…</div>'}]),true);
 // A real empty-state code block.
 assert.equal(isSubstantiveCandidate([{path:'preview/x.mjs',find:'return render(data);',
  replace:'if(!data||!data.length)return emptyState();\nreturn render(data);'}]),true);
 assert.ok(substantiveAdditions([{path:'p',find:'',replace:'export function emptyState(){return "<p>No records / لا سجلات</p>";}'}]).length>0);
});

test('whitespace-only and unchanged lines are insubstantial',()=>{
 assert.equal(isSubstantiveCandidate([{path:'p',find:'const a=1;',replace:'const a=1;\n   \n'}]),false);
 assert.equal(isSubstantiveCandidate([]),false);
 assert.equal(isSubstantiveCandidate(undefined),false);
});
