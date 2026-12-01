import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestSavedId } from '../src/scripts/saved-focus.ts';
const order = ['a','b','c','d','e'];
test('prefer next visible design after removal', () => { assert.equal(nearestSavedId(order,['a','e'],'c'),'e'); });
test('fall back to closest previous design', () => { assert.equal(nearestSavedId(order,['a','b'],'e'),'b'); });
test('empty selection has no next card', () => { assert.equal(nearestSavedId(order,[],'c'),undefined); });
test('unknown removed card falls back to first visible design in display order', () => { assert.equal(nearestSavedId(order,['d','b'],'unknown'),'b'); });
