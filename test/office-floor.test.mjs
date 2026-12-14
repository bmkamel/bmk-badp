import assert from 'node:assert/strict';
import test from 'node:test';
import {floorSlots, officePage, officeScript} from '../preview/office-page.mjs';
import {officeTeams, officeRoster} from '../preview/office-roster.mjs';

// The isometric office floor: every colleague sits at a desk inside their
// team's room, drawn back to front, with a status marker taken from the
// recorded control-room status (unverified roles are visibly dimmed).
const inside = ({x, y}) => Math.abs(x - 160) / 145 + Math.abs(y - 128) / 66 <= 1;

test('every team fits at separate desks inside its room, drawn back to front', () => {
  const largest = Math.max(...officeTeams.map(t => officeRoster.filter(r => r.team === t.id).length));
  assert.ok(largest <= 12, 'a room holds at most 12 desks');
  assert.throws(() => floorSlots(13), /office_room_capacity/);
  for (let n = 1; n <= 12; n++) {
    const slots = floorSlots(n);
    assert.equal(slots.length, n);
    for (const p of slots) assert.ok(inside(p), `slot outside floor for n=${n}: ${p.x},${p.y}`);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++)
      assert.ok(Math.hypot(slots[i].x - slots[j].x, slots[i].y - slots[j].y) >= 40, `desks overlap for n=${n}`);
    for (let i = 1; i < n; i++) assert.ok(slots[i].y >= slots[i - 1].y, 'painter order: back rows first');
    assert.deepEqual(slots.map(p => p.index).sort((a, b) => a - b), [...Array(n).keys()]);
  }
});

test('the floor marks every control-room status and keeps colleagues keyboard reachable', () => {
  for (const status of ['running','waiting','blocked','assigned','completed','available','needs_qualification','not_verified'])
    assert.ok(officeScript.includes(`'${status}'`), status);
  assert.match(officeScript, /'seat st-'/);
  assert.match(officeScript, /role:'button'/);
  assert.match(officeScript, /tabindex:'0'/);
  assert.match(officeScript, /function floorSlots/);
  assert.match(officeScript, /select\(c\.id, true\)/);
  assert.doesNotMatch(officeScript, /fill:'var\(/);
  for (const lang of ['en', 'ar']) {
    const html = officePage(lang);
    assert.match(html, /\.seat\.st-not_verified/);
    assert.match(html, /prefers-reduced-motion/);
    assert.ok(html.includes(lang === 'ar' ? 'اضغط على زميل في مكتبه' : 'Select a colleague at their desk'));
    assert.doesNotMatch(html, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/);
  }
});
