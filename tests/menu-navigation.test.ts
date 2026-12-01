import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigatesHere } from '../src/scripts/menu-navigation.ts';
const normal = {defaultPrevented:false,button:0,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false};
test('ordinary click and keyboard activation close the current menu',()=>{
  assert.equal(navigatesHere(normal,'',false),true);
  assert.equal(navigatesHere(normal,'_SELF',false),true);
});
test('modified activation and canceled links keep the current menu open',()=>{
  for(const key of ['altKey','ctrlKey','metaKey','shiftKey','defaultPrevented'] as const)assert.equal(navigatesHere({...normal,[key]:true},'',false),false,key);
  assert.equal(navigatesHere({...normal,button:1},'',false),false);
});
test('new contexts and downloads do not dismiss or unlock the current menu',()=>{
  for(const target of ['_blank','other','_parent','_top'])assert.equal(navigatesHere(normal,target,false),false,target);
  assert.equal(navigatesHere(normal,'',true),false);
});
