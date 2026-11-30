import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listRetainedVersions, readLivePictureInventory, auditPictureCoverage } from '../scripts/backup-audit-lib.ts';
const prefix='backups/d1/staging/';
const key=prefix+'2026-11-30.ckbak';
const v=(id:string,latest=false)=>'<Version><Key>'+key+'</Key><VersionId>'+id+'</VersionId><IsLatest>'+latest+'</IsLatest></Version>';
const marker='<DeleteMarker><Key>'+key+'</Key><VersionId>marker</VersionId><IsLatest>true</IsLatest></DeleteMarker>';
const page=(entries:string,next='')=>'<ListVersionsResult><IsTruncated>'+Boolean(next)+'</IsTruncated>'+entries+(next?'<NextKeyMarker>'+key+'</NextKeyMarker><NextVersionIdMarker>'+next+'</NextVersionIdMarker>':'')+'</ListVersionsResult>';
test('all retained versions for one date are kept across pages, including hidden versions',async()=>{
  let calls=0;
  const rows=await listRetainedVersions(prefix,async(k,id)=>{
    if(++calls===1){assert.equal(k,'');return page(marker+v('new'),'new');}
    assert.equal(k,key);assert.equal(id,'new');return page(v('old&amp;version'));
  });
  assert.deepEqual(rows,[{key,versionId:'new',hidden:true},{key,versionId:'old&version',hidden:true}]);
  assert.equal(calls,2);
});
test('incomplete listing fails closed on missing or repeated continuation, page exhaustion or malformed XML',async()=>{
  for(const xml of ['<Error/>','<ListVersionsResult><IsTruncated>true</IsTruncated></ListVersionsResult>',page(v('new'),'new'),'<ListVersionsResult><IsTruncated>false</IsTruncated><Version><Key>'+key+'</Key></Version></ListVersionsResult>']){
    await assert.rejects(listRetainedVersions(prefix,async()=>xml,2));
  }
  await assert.rejects(listRetainedVersions(prefix,async()=>page(v('new'),'new'),1),/incomplete/i);
});
test('empty listing is explicitly empty, not a proof of recovery',async()=>{
  assert.deepEqual(await listRetainedVersions(prefix,async()=>page('')),[]);
});


const inventory=(rows:unknown[],success=true)=>JSON.stringify([{success,results:rows}]);
test('current picture inventory is paginated, validated and cannot silently truncate',()=>{
  const rows=[{k:'u/a.jpg',d:null,r:'CK-test-a'},{k:'u/b.jpg',d:123,r:'CK-test-b'},{k:'u/c.jpg',d:null,r:'CK-test-c'}];
  const seen:string[]=[];
  const found=readLivePictureInventory((cursor,limit)=>{seen.push(cursor);return inventory(rows.filter(r=>r.k>cursor).slice(0,limit));},2);
  assert.deepEqual([...found.values()],rows);
  assert.deepEqual(seen,['','u/b.jpg']);
  for(const value of [inventory([],false),JSON.stringify([{results:[]}]),inventory([rows[1],rows[0]]),inventory([{...rows[0],d:-1}]),inventory([{...rows[0],r:'invalid'}])]) assert.throws(()=>readLivePictureInventory(()=>value,2));
  assert.throws(()=>readLivePictureInventory(()=>inventory(rows.slice(0,2)),2,1),/incomplete/i);
});
test('missing historical picture is excused only by recorded erasure or a matching tombstone',()=>{
  const live=readLivePictureInventory(()=>inventory([{k:'u/live.jpg',d:null,r:'CK-test-live'},{k:'u/deleted.jpg',d:123,r:'CK-test-deleted'},{k:'u/new.jpg',d:null,r:'CK-test-new'}]));
  const snapshot=[{k:'u/live.jpg',r:'CK-test-live'},{k:'u/deleted.jpg',r:'CK-test-deleted'},{k:'u/gone.jpg',r:'CK-test-gone'},{k:'u/unknown.jpg',r:'CK-test-unknown'}];
  const coverage=auditPictureCoverage(snapshot,live,new Set(['CK-test-gone']),new Set());
  assert.deepEqual(coverage.erased.map(r=>r.k),['u/deleted.jpg','u/gone.jpg']);
  assert.deepEqual(coverage.missing.map(r=>r.k),['u/live.jpg','u/unknown.jpg']);
  // A picture created after the newest snapshot also requires an independently listed backup.
  const current=auditPictureCoverage([...live.values()].filter(r=>r.d===null),live,new Set(),new Set(['u/live.jpg']));
  assert.deepEqual(current.missing.map(r=>r.k),['u/new.jpg']);
  const mismatch=auditPictureCoverage([{k:'u/live.jpg',r:'CK-test-other'}],live,new Set(['CK-test-other']),new Set(['u/live.jpg']));
  assert.equal(mismatch.conflicts.length,1);
});
