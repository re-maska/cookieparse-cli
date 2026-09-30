import test from 'node:test';
import assert from 'node:assert/strict';
import { formatTable, parseHeaderFile, parseSetCookie } from '../src/cookies.ts';

test('parses a session cookie with scope flags', () => {
  const cookie = parseSetCookie(
    'Set-Cookie: sid=abc123; Path=/; Domain=app.test; Secure; HttpOnly; SameSite=Lax',
  );
  assert.equal(cookie.name, 'sid');
  assert.equal(cookie.value, 'abc123');
  assert.equal(cookie.domain, 'app.test');
  assert.equal(cookie.path, '/');
  assert.equal(cookie.secure, true);
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite, 'Lax');
  assert.deepEqual(cookie.flags, ['Secure', 'HttpOnly', 'SameSite=Lax']);
});

test('keeps max-age and expires distinct', () => {
  const cookie = parseSetCookie(
    'theme="dark mode"; Max-Age=3600; Expires=Wed, 21 Oct 2015 07:28:00 GMT',
  );
  assert.equal(cookie.value, 'dark mode');
  assert.equal(cookie.maxAge, 3600);
  assert.equal(cookie.expires, '2015-10-21T07:28:00.000Z');
  assert.deepEqual(cookie.flags, ['Max-Age=3600']);
});

test('marks an unparseable expiry as invalid', () => {
  const cookie = parseSetCookie('token=abc; Expires=not-a-date');
  assert.equal(cookie.expires, 'invalid');
});

test('rejects a malformed cookie pair', () => {
  assert.throws(() => parseSetCookie('missing-separator'), /cookie pair/);
  assert.throws(() => parseSetCookie('bad name=value'), /invalid cookie name/);
});

test('formats a table and handles an empty result', () => {
  const table = formatTable([parseSetCookie('a=1; Secure')]);
  assert.match(table, /^Name\s+Value/);
  assert.match(table, /Secure/);
  assert.equal(formatTable([]), 'No cookies parsed.');
});

test('reads header files while skipping comments and blanks', () => {
  const cookies = parseHeaderFile('# dump\n\nb=2; HttpOnly\nSet-Cookie: c=3\n');
  assert.deepEqual(cookies.map((cookie) => cookie.name), ['b', 'c']);
});

test('adds line context to parse errors', () => {
  assert.throws(() => parseHeaderFile('ok=1\nbad'), /line 2: cookie pair/);
});
