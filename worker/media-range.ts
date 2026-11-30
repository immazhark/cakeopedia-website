// Static assets on Workers answer Range requests with the whole file and no Accept-Ranges header. iOS Safari will not play an MP4 without
// byte-range support, so legacy and Atelier video routes are served through this helper: single-range 206 responses, 416 for unsatisfiable ranges.
// shortcut: reads the whole clip into memory (check-media caps clips at 1.5 MB); switch to streaming slices if clips ever grow past a few MB.
export interface AssetFetcher { fetch(request: Request): Promise<Response> }

export async function serveWithRanges(request: Request, assets: AssetFetcher): Promise<Response> {
  // Let the asset origin evaluate cache preconditions before slicing. Never forward Range or If-Range.
  const conditions = new Headers();
  for (const name of ['If-Match', 'If-Unmodified-Since', 'If-None-Match', 'If-Modified-Since']) {
    const value = request.headers.get(name);
    if (value !== null) conditions.set(name, value);
  }
  const res = await assets.fetch(new Request(request.url, { method: 'GET', headers: conditions }));
  if (res.status !== 200) return res;
  const bytes = new Uint8Array(await res.arrayBuffer()), size = bytes.byteLength;
  const headers = new Headers(res.headers); headers.set('Accept-Ranges', 'bytes'); headers.delete('Content-Encoding');
  const head = request.method === 'HEAD';
  const full = () => { headers.set('Content-Length', String(size)); return new Response(head ? null : bytes, { status: 200, headers }); };
  const m = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get('Range') ?? '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return full(); // no Range, or one we do not understand (multi-range): the whole file is a valid answer
  // RFC 9110 §13.1.5: only a matching strong validator permits resuming an old representation.
  // Date validators are conservatively treated as unverified: this binding cannot establish their strength.
  const validator = request.headers.get('If-Range');
  const etag = headers.get('ETag');
  if (validator !== null && (!/^"[^"\r\n]*"$/.test(validator) || validator !== etag || res.headers.has('Content-Encoding'))) return full();
  let start: number, end: number;
  if (m[1] === '') { const n = Number(m[2]); start = Math.max(0, size - n); end = size - 1; if (n === 0) start = size; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' } });
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`); headers.set('Content-Length', String(end - start + 1));
  return new Response(head ? null : bytes.slice(start, end + 1), { status: 206, headers });
}
