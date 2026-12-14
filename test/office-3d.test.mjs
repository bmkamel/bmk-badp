import assert from 'node:assert/strict';
import test from 'node:test';
import {officeRoster, officeTeams} from '../preview/office-roster.mjs';
import {layout3d, personLook, route3d, walkAt} from '../preview/office-3d.mjs';
import {officePage, officeScript} from '../preview/office-page.mjs';

// The 3D office is a view of the same recorded data: every role gets one desk
// in its own team area, people are an original mix of women and men, and
// walking routes use corridors instead of cutting through other teams' areas.
const colleagues = officeRoster.map(r => ({...r, status: 'available'}));

test('every role has one desk in its team area and no two desks overlap', () => {
  const plan = layout3d(officeTeams, colleagues);
  assert.equal(Object.keys(plan.seats).length, colleagues.length);
  const zone = id => plan.zones.find(z => z.id === id);
  for (const c of colleagues) {
    const s = plan.seats[c.id], z = zone(c.team);
    assert.ok(s && z, c.id);
    assert.ok(Math.abs(s.x - z.x) < z.w / 2 && Math.abs(s.z - z.z) < z.d / 2, c.id + ' sits inside ' + c.team);
  }
  const all = Object.values(plan.seats);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++)
    assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) >= 1.5, 'desks keep apart');
  for (let i = 0; i < plan.zones.length; i++) for (let j = i + 1; j < plan.zones.length; j++) {
    const a = plan.zones[i], b = plan.zones[j];
    assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2, a.id + ' and ' + b.id + ' do not overlap');
  }
  assert.ok(plan.zones.some(z => z.id === 'all'), 'the lobby with the owner is on the floor');
  const crowd = [...colleagues, ...Array.from({length: 7}, (_, i) => ({id: 'extra-' + i, team: 'quality', status: 'available'}))];
  const big = layout3d(officeTeams, crowd);
  assert.equal(Object.keys(big.seats).length, crowd.length, 'a team larger than 12 still gets a desk for everyone');
  const q = big.zones.find(z => z.id === 'quality');
  for (const c of crowd.filter(c => c.team === 'quality')) assert.ok(Math.abs(big.seats[c.id].z - q.z) < q.d / 2 - .9, c.id + ' desk fits the deeper area');
  for (const [from, to] of [['extra-6', 'browser-qa'], ['extra-6', 'company-director']]) {
    const route = route3d(big, from, to);
    assert.ok(route.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)), from + ' → ' + to + ' has a finite route');
  }
});

test('people are a deterministic, original mix of women and men', () => {
  const looks = colleagues.map(c => personLook(c.id));
  assert.deepEqual(personLook('quality-lead'), personLook('quality-lead'));
  const women = looks.filter(l => l.gender === 'woman').length;
  assert.ok(women >= colleagues.length * .4 && women <= colleagues.length * .6, `balanced mix, got ${women} women of ${colleagues.length}`);
  assert.ok(new Set(looks.map(l => l.skin)).size >= 4, 'diverse skin tones');
  assert.ok(new Set(looks.map(l => l.hairStyle)).size >= 5, 'varied hair');
  for (const l of looks) assert.ok(l.gender === 'woman' ? ['long', 'bob', 'bun', 'ponytail'].includes(l.hairStyle) : ['short', 'buzz', 'side', 'curly'].includes(l.hairStyle));
});

test('walking routes start at the desk, end at the target and keep out of other teams', () => {
  const plan = layout3d(officeTeams, colleagues);
  const inside = (p, z) => Math.abs(p.x - z.x) < z.w / 2 - .05 && Math.abs(p.z - z.z) < z.d / 2 - .05;
  const pairs = [['browser-qa', 'quality-lead'], ['product-owner', 'unit-test-specialist'], ['company-director', 'owner'], ['release-verifier', 'owner']];
  for (const [from, to] of pairs) {
    const route = route3d(plan, from, to);
    const a = colleagues.find(c => c.id === from), b = to === 'owner' ? null : colleagues.find(c => c.id === to);
    assert.deepEqual(route[0], {x: plan.seats[from].x, z: plan.seats[from].z});
    const end = route[route.length - 1], goal = to === 'owner' ? plan.owner : plan.seats[to];
    assert.ok(Math.hypot(end.x - goal.x, end.z - goal.z) < 2, from + ' reaches ' + to);
    const allowed = new Set([a.team, b ? b.team : 'all']);
    for (let i = 1; i < route.length; i++) for (let k = 0; k <= 10; k++) {
      const p = {x: route[i - 1].x + (route[i].x - route[i - 1].x) * k / 10, z: route[i - 1].z + (route[i].z - route[i - 1].z) * k / 10};
      for (const z of plan.zones) if (!allowed.has(z.id)) assert.ok(!inside(p, z), `${from} → ${to} cuts through ${z.id}`);
    }
  }
  const same = route3d(plan, 'browser-qa', 'quality-lead'), seats = Object.entries(plan.seats).filter(([id]) => id !== 'browser-qa' && id !== 'quality-lead');
  for (let i = 1; i < same.length; i++) for (let k = 0; k <= 20; k++) {
    const p = {x: same[i - 1].x + (same[i].x - same[i - 1].x) * k / 20, z: same[i - 1].z + (same[i].z - same[i - 1].z) * k / 20};
    for (const [id, s] of seats) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > .5, 'walks around ' + id + ' instead of through their chair');
  }
  const route = same;
  assert.deepEqual(walkAt(route, 0, 1.2).at, route[0], 'a walk starts seated at the desk');
  assert.equal(walkAt(route, 0, 1.2).moving, false);
});

test('the office offers a 3D view with a 2D fallback, in both languages', () => {
  for (const lang of ['en', 'ar']) {
    const html = officePage(lang);
    assert.match(html, /<canvas id="office-3d"/);
    assert.match(html, /id="view-3d"[^>]*aria-pressed/);
    assert.match(html, /id="view-2d"[^>]*aria-pressed/);
    assert.ok(html.includes(lang === 'ar' ? 'ثلاثي الأبعاد' : '3D view'));
  }
  for (const lang of ['en', 'ar']) {
    const html = officePage(lang);
    assert.match(html, /<select id="light-mode"[^>]*>[\s\S]*value="day"[\s\S]*value="night"/);
    assert.match(html, /<input type="checkbox" id="role-labels"/);
    assert.match(html, /<input type="checkbox" id="low-power"/);
    assert.match(html, /id="live-work"/);
    assert.ok(html.includes(lang === 'ar' ? 'يعمل الآن' : 'Working now'));
  }
  for (const marker of ["getContext('webgl'", 'webglcontextlost', 'prefers-reduced-motion: reduce', 'function office3d', 'function layout3d', 'function personLook', 'p3-tag', 'badp-office-3d'])
    assert.ok(officeScript.includes(marker), marker);
  assert.doesNotMatch(officeScript, /https?:\/\/(?!www\.w3\.org)/, 'no external assets are loaded');
});
