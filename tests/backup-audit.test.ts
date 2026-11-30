import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listRetainedVersions } from '../scripts/backup-audit-lib.ts';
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
