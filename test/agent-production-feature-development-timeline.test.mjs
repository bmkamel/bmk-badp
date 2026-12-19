import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature-development-timeline: developmentTimeline behaviour',()=>{
 assert.equal(typeof mod.developmentTimeline,'function','export developmentTimeline must exist');
 const h=mod.developmentTimeline('test','en');assert.match(h,/aria-current="step"/u);assert.match(h,/<ol/u);
 assert.match(mod.developmentTimeline('failed','en'),/role="alert"/u);
 assert.match(mod.developmentTimeline('test','ar'),/dir="rtl"/u);
});
