import assert from 'node:assert/strict';
import { test } from 'node:test';
import { thumbFresh } from '../src/scripts/enquiry-draft.ts';

const bytes = new ArrayBuffer(4), now = 1_000_000_000_000;
test('a preview is kept only while the upload session could still use it', () => {
  assert.equal(thumbFresh({ type: 'image/jpeg', bytes, at: now - 54 * 60_000 }, now), true);
  assert.equal(thumbFresh({ type: 'image/jpeg', bytes, at: now - 56 * 60_000 }, now), false, 'expired');
  assert.equal(thumbFresh({ type: 'image/jpeg', bytes, at: now + 3600_000 }, now), false, 'future timestamp');
  assert.equal(thumbFresh({ type: 'image/jpeg', bytes }, now), false, 'pre-fix record without a timestamp');
  assert.equal(thumbFresh({ type: 'image/jpeg', bytes: 'x' as never, at: now }, now), false, 'malformed bytes');
  assert.equal(thumbFresh(undefined, now), false);
});
