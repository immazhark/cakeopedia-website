import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glyphs, iconPath, iconStroke, icons } from '../src/scripts/icons.ts';
test('all shared glyphs are valid static vector primitives and preserve the single stroke family', () => {
  assert.equal(iconStroke,'1.65');
  for(const [name,path] of Object.entries(glyphs)){
    assert.equal(iconPath(name),path);
    assert.match(path,/^<(path|rect|circle) /);
    assert.doesNotMatch(path,/<script|on\w+=|href=|<image/i);
  }
  assert.equal(iconPath('design'),iconPath('enquiry'));
  assert.notEqual(iconPath('enquiry'),iconPath('grid'));
  assert.throws(()=>iconPath('toString'),/Unknown Cakeopedia icon/);
  for(const [name,html] of Object.entries(icons)){
    assert.ok(html.includes(iconPath(name)));
    assert.match(html,/stroke-width="1.65"/);
    assert.match(html,/aria-hidden="true" focusable="false"/);
  }
});
