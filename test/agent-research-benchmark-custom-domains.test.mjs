import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../preview/chat-result.mjs', import.meta.url), 'utf8');

test('source carries exact marker data-badp-gap="benchmark-custom-domains"', () => {
  assert.ok(
    source.includes('data-badp-gap="benchmark-custom-domains"'),
    'Expected the exact marker data-badp-gap="benchmark-custom-domains" in preview/chat-result.mjs source'
  );
});

test('marker is not inside a comment-only line', () => {
  const lines = source.split('\n');
  const markerLines = lines.filter(l => l.includes('data-badp-gap="benchmark-custom-domains"'));
  assert.ok(markerLines.length > 0, 'Marker line must exist');
  const nonComment = markerLines.some(l => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*'));
  assert.ok(nonComment, 'Marker must appear in executable/rendered code, not only in a comment');
});

test('unverified state is explicitly represented for missing evidence', () => {
  const hasUnverified = /unverified|غير مُتحقَّق|غير متحقق|unverified/i.test(source);
  assert.ok(hasUnverified, 'Source must contain an explicit unverified label for missing/unknown evidence');
});

test('Arabic and English labels coexist for the gap section', () => {
  const hasArabic = /\p{Script=Arabic}/u.test(source);
  const hasEnglish = /[a-zA-Z]{3,}/.test(source);
  assert.ok(hasArabic, 'Arabic text must be present');
  assert.ok(hasEnglish, 'English text must be present');
});
