import { isSafeKey } from './backup-r2-run-lib.ts';
import { REFERENCE } from '../worker/erase.ts';

// Read-only S3 ListObjectVersions pagination for the known backup prefix. Reject ambiguous or incomplete listings.
export interface RetainedVersion { key: string; versionId: string; hidden: boolean }
const decodeXml = (s: string) => s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, entity => {
  const named: Record<string,string> = { '&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'" };
  if (Object.hasOwn(named,entity)) return named[entity]!;
  const n = entity.startsWith('&#x') ? parseInt(entity.slice(3,-1),16) : Number(entity.slice(2,-1));
  if (!Number.isSafeInteger(n) || n < 1 || n > 0x10ffff) throw new Error('Invalid XML entity.');
  return String.fromCodePoint(n);
});
const field = (xml: string, tag: string) => {
  const m = new RegExp('<'+tag+'>([^<]*)</'+tag+'>').exec(xml);
  return m ? decodeXml(m[1]!) : null;
};
export async function listRetainedVersions(prefix: string, read: (keyMarker: string, versionMarker: string) => Promise<string>, maxPages = 100): Promise<RetainedVersion[]> {
  const rows: RetainedVersion[] = [], hidden = new Set<string>(), seen = new Set<string>(), cursors = new Set<string>();
  let k = '', id = '';
  for (let page = 0; page < maxPages; page++) {
    const xml = await read(k,id);
    if (!/<ListVersionsResult(?:\s[^>]*)?>[\s\S]*<\/ListVersionsResult>/.test(xml)) throw new Error('Invalid backup listing.');
    const truncated = field(xml,'IsTruncated');
    if (truncated !== 'true' && truncated !== 'false') throw new Error('Missing listing completion state.');
    const blocks = [...xml.matchAll(/<(Version|DeleteMarker)>[\s\S]*?<\/\1>/g)];
    if (blocks.length !== (xml.match(/<(?:Version|DeleteMarker)>/g) ?? []).length) throw new Error('Incomplete listing entry.');
    for (const m of blocks) {
      const key = field(m[0],'Key'), versionId = field(m[0],'VersionId'), latest = field(m[0],'IsLatest');
      if (!key?.startsWith(prefix) || !versionId || (latest !== 'true' && latest !== 'false')) throw new Error('Invalid backup listing entry.');
      if (m[1] === 'DeleteMarker') { if (latest === 'true') hidden.add(key); continue; }
      const identity = JSON.stringify([key,versionId]);
      if (seen.has(identity)) throw new Error('Repeated backup version in listing.');
      seen.add(identity); rows.push({key,versionId,hidden:false});
    }
    if (truncated === 'false') return rows.map(v => ({...v,hidden:hidden.has(v.key)}));
    k = field(xml,'NextKeyMarker') ?? ''; id = field(xml,'NextVersionIdMarker') ?? '';
    const cursor = JSON.stringify([k,id]);
    if (!k.startsWith(prefix) || !id || cursors.has(cursor)) throw new Error('Incomplete listing continuation.');
    cursors.add(cursor);
  }
  throw new Error('Incomplete backup listing: page limit reached.');
}


export interface PictureIdentity { k:string; r:string }
export interface LivePicture extends PictureIdentity { d:number|null }
const validIdentity = (row: unknown): row is PictureIdentity => {
  if (!row || typeof row !== 'object') return false;
  const v = row as Partial<PictureIdentity>;
  return isSafeKey(v.k) && typeof v.r === 'string' && REFERENCE.test(v.r);
};
/** A missing row in a truncated live inventory must not be mistaken for a completed erasure. */
export function readLivePictureInventory(readPage:(after:string,limit:number)=>string,pageSize=1000,maxPages=1000):Map<string,LivePicture>{
  if(!Number.isSafeInteger(pageSize)||pageSize<1||!Number.isSafeInteger(maxPages)||maxPages<1)throw new Error('Invalid picture inventory bounds.');
  const live=new Map<string,LivePicture>();let cursor='';
  for(let i=0;i<maxPages;i++){
    const text=readPage(cursor,pageSize), start=text.indexOf('[');
    if(start<0)throw new Error('Missing picture inventory.');
    const sets=JSON.parse(text.slice(start)) as {success?:unknown;results?:unknown}[];
    if(!Array.isArray(sets)||sets.length!==1||sets[0]?.success!==true||!Array.isArray(sets[0].results))throw new Error('Invalid live picture inventory.');
    const rows=sets[0].results as (PictureIdentity & {d:unknown})[];
    if(rows.length>pageSize)throw new Error('Unexpected picture page size.');
    for(const row of rows){
      if(!validIdentity(row)||row.k<=cursor||!(row.d===null||(typeof row.d==='number'&&Number.isSafeInteger(row.d)&&row.d>=0)))throw new Error('Invalid or non-progressing live picture inventory.');
      cursor=row.k;live.set(cursor,{k:row.k,r:row.r,d:row.d});
    }
    if(rows.length<pageSize)return live;
  }
  throw new Error('Live picture inventory incomplete: page limit reached.');
}
export function auditPictureCoverage(attached:PictureIdentity[],live:Map<string,LivePicture>,erasedReferences:Set<string>,pictures:Set<string>){
  const listed:PictureIdentity[]=[],erased:PictureIdentity[]=[],missing:PictureIdentity[]=[],conflicts:PictureIdentity[]=[];
  for(const row of attached){
    if(!validIdentity(row))throw new Error('Invalid picture identity in retained snapshot.');
    const current=live.get(row.k), recorded=erasedReferences.has(row.r);
    if(current&&(current.r!==row.r||(current.d===null&&recorded)))conflicts.push(row);
    else if((current&&current.d!==null)||(!current&&recorded))erased.push(row);
    else if(pictures.has(row.k))listed.push(row);
    else missing.push(row);
  }
  return {listed,erased,missing,conflicts};
}
