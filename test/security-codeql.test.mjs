import test from 'node:test';
import assert from 'node:assert/strict';
import {textExcerpt} from '../src/discovery-research.mjs';
import {stripHtmlToText} from '../src/research-cycle.mjs';
import {stripCommentsForValueGate, unusedDeclarations} from '../src/value-gate.mjs';

// Regression tests for the 10 high-severity CodeQL alerts (batch C):
// js/double-escaping, js/incomplete-multi-character-sanitization (x2),
// js/incomplete-sanitization, js/bad-tag-filter, js/incomplete-hostname-regexp
// and js/incomplete-url-substring-sanitization are fixed in code; the
// hostname/substring fixes live in the transport tests, which now compare
// parsed URL hostnames exactly instead of substring-matching URLs.
test('entity decoding is single-pass: &amp;lt; never double-unescapes to <', () => {
  assert.equal(textExcerpt('&amp;lt;script&amp;gt;'), '&lt;script&gt;');
  assert.equal(textExcerpt('&lt;b&gt; &amp; &#65;&#x42;'), '<b> & AB');
});
test('script/style stripping handles case, end-tag attributes and nesting', () => {
  assert.equal(textExcerpt('<SCRIPT>alert(1)</SCRIPT foo="bar">hi'), 'hi');
  assert.doesNotMatch(textExcerpt('<<script>script>alert(2)'), /<\/?script\b[^>]*>/i);
  assert.doesNotMatch(stripHtmlToText('<<script>script>alert(1)</script> ok'), /<\/?script\b[^>]*>/i);
  assert.equal(stripHtmlToText('<SCRIPT>x</SCRIPT >ok').trim(), 'ok');
});
test('comment stripping cannot be bypassed by reassembled comment markers', () => {
  assert.equal(stripCommentsForValueGate('<!-- a --><!-- b -->'), '');
  assert.equal(stripCommentsForValueGate('/* a *//* b */'), '');
  // Nested markers are stripped repeatedly, not left as hidden content.
  assert.doesNotMatch(stripCommentsForValueGate('<!--<!-- -->x-->'), /<!--[\s\S]*-->/);
});
test('unused-declaration scan escapes every regex metacharacter in names', () => {
  assert.deepEqual(unusedDeclarations([{replace: 'const a$b = 1;'}]), ['a$b']);
  assert.deepEqual(unusedDeclarations([{replace: 'const a$b = 1; use(a$b);'}]), []);
});
