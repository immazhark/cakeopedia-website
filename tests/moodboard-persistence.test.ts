import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/scripts/storage.ts';

const storage = () => {
  const values = new Map<string, string>();
  let blocked = false;
  const backing: Storage = {
    get length() { return values.size; },
    clear() { values.clear(); },
    getItem(key) { return values.get(key) ?? null; },
    key(index) { return [...values.keys()][index] ?? null; },
    removeItem(key) { values.delete(key); },
    setItem(key, value) { if (blocked) throw Error('synthetic denied write'); values.set(key, value); },
  };
  return { backing, block: (value: boolean) => { blocked = value; } };
};

test('successful write explicitly reports persistence', () => {
  const { backing } = storage();
  const s = createStore(() => backing);
  assert.equal(s.set('saved', '["blush-gold"]'), true);
  assert.equal(createStore(() => backing).get('saved'), '["blush-gold"]');
});
test('denied write reports page-only storage and preserves previous durable value', () => {
  const { backing, block } = storage();
  const s = createStore(() => backing);
  s.set('saved', '["blush-gold"]');
  block(true);
  assert.equal(s.set('saved', '[]'), false);
  assert.equal(s.get('saved'), '[]');
  assert.equal(backing.getItem('saved'), '["blush-gold"]');
  block(false);
  assert.equal(s.set('saved', '[]'), true);
  assert.equal(createStore(() => backing).get('saved'), '[]');
});
test('unavailable browser storage reports failure and retains the local page value', () => {
  const s = createStore(() => { throw Error('synthetic blocked storage'); });
  assert.equal(s.set('saved', '["blush-gold"]'), false);
  assert.equal(s.get('saved'), '["blush-gold"]');
});
