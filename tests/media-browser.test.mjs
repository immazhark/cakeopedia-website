import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserMediaProblems } from '../scripts/media-lib.mjs';

const good = { u: '/atelier/video/example.mp4', s: 200, t: 'video/mp4', l: '10', rs: 206, cr: 'bytes 0-1/10', rt: 'video/mp4', rl: '2', rb: 2, rr: 'bytes' };
test('authenticated media audit accepts an exact two-byte video range and ordinary images', () => {
  assert.deepEqual(browserMediaProblems([good, { u: '/brand/badge.webp', s: 200, t: 'image/webp', l: '100' }]), []);
});
for (const [name, change] of [
  ['impossible total', { cr: 'bytes 0-1/1' }],
  ['HEAD total mismatch', { cr: 'bytes 0-1/11' }],
  ['wrong GET content-type', { rt: 'text/html' }],
  ['wrong GET content-length', { rl: '3' }],
  ['wrong GET body length', { rb: 1 }],
  ['missing GET Accept-Ranges', { rr: null }],
  ['redirect', { rs: 302 }],
  ['missing range body', { rb: undefined }],
]) {
  test('authenticated media audit rejects ' + name, () => {
    assert.equal(browserMediaProblems([{ ...good, ...change }]).length, 1);
  });
}
