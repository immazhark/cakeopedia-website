import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { checkOrigin } from '../scripts/check-media-origin.mjs';
import { mediaAuditTarget, mediaAuditHeaders } from '../scripts/media-audit-target.mjs';

test('origin check passes good files and reports 404, wrong type, redirect and empty body', async () => {
  const routes = {
    '/media/img/a-480.avif': [200, 'image/avif', '12345'], '/media/img/b.webp': [200, 'image/jpeg', '5'], '/media/img/c.jpg': [302, 'text/html', '0'],
    '/media/video/d.mp4': [200, 'video/mp4', '0'], '/media/video/e.mp4': [200, 'video/mp4; codecs=avc1', '9'],
  };
  const srv = createServer((q, r) => {
    if (q.method === 'GET' && q.url === '/media/video/e.mp4') {
      r.writeHead(206, { 'content-type': 'video/mp4; codecs=avc1', 'content-length': '2', 'accept-ranges': 'bytes', 'content-range': 'bytes 0-1/9' }); r.end(Buffer.alloc(2)); return;
    }
    const [s, t, l] = routes[q.url] ?? [404, 'text/html', '0']; r.writeHead(s, { 'content-type': t, 'content-length': l }); r.end();
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const f = await checkOrigin(base, [...Object.keys(routes), '/media/img/missing.webp']);
  srv.close();
  assert.equal(f.length, 4, f.join('\n'));
  assert.ok(f.some((x) => x.includes('b.webp') && x.includes('content-type')));
  assert.ok(f.some((x) => x.includes('c.jpg') && x.includes('302')));
  assert.ok(f.some((x) => x.includes('d.mp4') && x.includes('empty')));
  assert.ok(f.some((x) => x.includes('missing') && x.includes('404')));
});

test('media origin gate detects videos whose HEAD passes but partial-content delivery is broken', async () => {
  const paths = ['/atelier/video/good.mp4', '/atelier/video/ignored.mp4', '/atelier/video/wrong.mp4'];
  const srv = createServer((q, r) => {
    if (q.method === 'HEAD') {
      r.writeHead(200, { 'content-type': 'video/mp4', 'content-length': '10' }); r.end(); return;
    }
    assert.equal(q.headers.range, 'bytes=0-1');
    if (q.url === paths[1]) { r.writeHead(200, { 'content-type': 'video/mp4', 'content-length': '10' }); r.end(Buffer.alloc(10)); return; }
    r.writeHead(206, { 'content-type': 'video/mp4', 'content-length': '2', 'accept-ranges': 'bytes', 'content-range': q.url === paths[0] ? 'bytes 0-1/10' : 'bytes 2-3/10' });
    r.end(Buffer.alloc(2));
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  try {
    const f = await checkOrigin('http://127.0.0.1:' + srv.address().port, paths);
    assert.equal(f.length, 2, f.join('\n'));
    assert.ok(f.some(x => x.includes('ignored.mp4')));
    assert.ok(f.some(x => x.includes('wrong.mp4')));
    assert.ok(!f.some(x => x.includes('good.mp4')));
  } finally { await new Promise(ok => srv.close(ok)); }
});

async function withServer(fn) {
  const requests = [];
  const srv = createServer((q, r) => { requests.push({path:q.url, token:q.headers['cf-access-client-secret']}); r.writeHead(200, {'content-type':'image/webp','content-length':'12'}); r.end(); });
  await new Promise(ok => srv.listen(0,'127.0.0.1',ok));
  try { await fn(`http://127.0.0.1:${srv.address().port}`,requests); }
  finally { await new Promise(ok => srv.close(ok)); }
}
test('Access headers never reach an unapproved local target', async () => {
  await withServer(async (base,requests) => {
    await assert.rejects(checkOrigin(base,['/media/img/cake.webp'],{'CF-Access-Client-Id':'synthetic-id','CF-Access-Client-Secret':'synthetic-secret'}),/credentials.*staging/i);
    assert.equal(requests.length,0);
  });
});
test('absolute, protocol-relative and traversal media paths abort before any request', async () => {
  await withServer(async (base,requests) => {
    for (const bad of [base+'/media/img/cake.webp',base.replace('http:','')+'/media/img/cake.webp','/media/../brand/cake.webp','/media/img/cake.webp?x=1']) {
      await assert.rejects(checkOrigin(base,['/media/img/good.webp',bad]),/unsafe media path/i);
    }
    assert.equal(requests.length,0);
  });
});
test('ordinary local media audit still works', async () => {
  await withServer(async (base,requests) => {
    assert.deepEqual(await checkOrigin(base,['/media/img/cake.webp']),[]);
    assert.equal(requests.length,1);
    assert.equal(requests[0].token,undefined);
  });
});
test('approved target policy and paired credentials fail closed without disclosing inputs', () => {
  const staging = 'https://cakeopedia-staging.mazharkhan-it.workers.dev';
  const path = '/atelier/img/cake-480.webp';
  assert.deepEqual(mediaAuditTarget(staging,[path],true),{origin:staging,paths:[path]});
  assert.equal(mediaAuditTarget('https://cakeopedia.com',[path]).origin,'https://cakeopedia.com');
  for (const base of ['https://cakeopedia.com.evil.invalid','https://evil.invalid','http://cakeopedia.com',staging+'/admin',staging+'?x=private-marker','https://user:private-marker@cakeopedia.com']) {
    assert.throws(()=>mediaAuditTarget(base,[path]),e=>!e.message.includes('private-marker'));
  }
  assert.throws(()=>mediaAuditTarget('https://cakeopedia.com',[path],true),/credentials.*staging/i);
  assert.throws(()=>mediaAuditTarget(staging,[]),/No media references/);
  assert.throws(()=>mediaAuditTarget(staging,['/media/%2e%2e/brand/cake.webp']),/unsafe media path/i);
  assert.deepEqual(mediaAuditHeaders({}),{});
  assert.throws(()=>mediaAuditHeaders({CF_ACCESS_CLIENT_ID:'synthetic-id'}),/Both Access/);
  assert.throws(()=>mediaAuditHeaders({CF_ACCESS_CLIENT_SECRET:'synthetic-secret'}),/Both Access/);
  assert.deepEqual(mediaAuditHeaders({CF_ACCESS_CLIENT_ID:'synthetic-id',CF_ACCESS_CLIENT_SECRET:'synthetic-secret'}),{'CF-Access-Client-Id':'synthetic-id','CF-Access-Client-Secret':'synthetic-secret'});
});
