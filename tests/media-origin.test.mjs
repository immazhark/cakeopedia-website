import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { checkOrigin } from '../scripts/check-media-origin.mjs';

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
