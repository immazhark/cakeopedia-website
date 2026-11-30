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
