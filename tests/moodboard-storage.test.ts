import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore } from '../src/scripts/storage.ts';

test('a durable removal by another tab does not resurrect the stale in-memory moodboard',()=>{
  const values=new Map<string,string>();
  const backing=():Storage=>({get length(){return values.size;},key:(i:number)=>[...values.keys()][i]??null,getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);},clear:()=>values.clear()});
  const a=createStore(backing),b=createStore(backing);
  a.set('saved','["blush-gold"]');
  assert.equal(b.get('saved'),'["blush-gold"]');
  b.del('saved');
  assert.equal(a.get('saved'),null);
});
test('when storage writes are blocked the latest in-memory value still works',()=>{
  const backing=()=>({getItem:()=> 'old',setItem:()=>{throw Error('blocked')},removeItem:()=>{throw Error('blocked')}}) as unknown as Storage;
  const s=createStore(backing);
  s.set('saved','new');assert.equal(s.get('saved'),'new');
  s.del('saved');assert.equal(s.get('saved'),null);
});
