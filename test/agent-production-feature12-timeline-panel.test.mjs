import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../preview/development.mjs';

test('feature12-timeline-panel: timelinePanel behaviour',()=>{
 assert.equal(typeof mod.timelinePanel,'function','export timelinePanel must exist');
 assert.match(mod.timelinePanel('test','en'),/<section/u);assert.match(mod.timelinePanel('test','en'),/aria-current/u);
 assert.match(mod.timelinePanel('failed','en'),/role="alert"/u);
 assert.match(mod.timelinePanel('test','ar'),/dir="rtl"/u);
});
