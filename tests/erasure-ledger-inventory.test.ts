import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLedger, readLedgerInventory } from '../scripts/erasure-ledger-lib.ts';

test('duplicate references retain the earliest erasure and malformed timestamps or extra fields are refused', () => {
  assert.equal(parseLedger('CK-test-one\t1000\towner\nCK-test-one\t2000\tretention\n').get('CK-test-one')?.at, 1000);
  for (const row of ['CK-test-one\t9999999999999999\towner','CK-test-one\t1\towner\tunexpected']) assert.throws(() => parseLedger(row), /malformed/);
});
const row=(r:string,t=1000)=>({r,t,s:'owner'});
const result=(rows:unknown[],success=true)=>JSON.stringify([{success,results:rows}]);
test('complete ledger inventory crosses page boundaries without dropping records', () => {
  const seen:string[]=[];
  const ledger=readLedgerInventory((cursor,limit)=>{
    seen.push(cursor);assert.equal(limit,2);
    return result(cursor===''?[row('CK-test-a'),row('CK-test-b')]:cursor==='CK-test-b'?[row('CK-test-c')]:[]);
  },2);
  assert.equal(ledger.size,3);assert.deepEqual(seen,['','CK-test-b']);
});
test('incomplete or malformed provider ledger output fails closed', () => {
  for (const response of [result([],false), JSON.stringify([{results:[]}]), result([row('CK-test-b'),row('CK-test-a')]),result([row('CK-test-a',-1)]),result([{r:'CK-test-a',t:1000,s:'unknown'}])]) {
    assert.throws(()=>readLedgerInventory(()=>response,2,2));
  }
  assert.throws(()=>readLedgerInventory(()=>result([row('CK-test-a'),row('CK-test-b')]),2,1),/incomplete/i);
});
