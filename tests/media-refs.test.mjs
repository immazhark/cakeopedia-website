import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mediaRefs, allRefs } from '../scripts/media-lib.mjs';

test('media inventory covers legacy images, Couture Atelier assets, brand assets and both studio clips', () => {
  const markup = '<img src="/media/img/test-480.avif"><img srcset="/atelier/img/minis-480.webp 480w, /atelier/img/minis.webp 1050w"><meta content="https://cakeopedia.com/brand/badge-480.webp"><div data-clips="[{&quot;src&quot;:&quot;/atelier/video/minis-loop.mp4&quot;},{&quot;src&quot;:&quot;/atelier/video/heorshe-loop.mp4&quot;}]"></div>';
  assert.deepEqual(new Set(mediaRefs(markup)), new Set([
    '/media/img/test-480.avif', '/atelier/img/minis-480.webp', '/atelier/img/minis.webp',
    '/brand/badge-480.webp', '/atelier/video/minis-loop.mp4', '/atelier/video/heorshe-loop.mp4',
  ]));
});

test('built CSS background media joins HTML media inventory without duplicates', () => {
  const dist = mkdtempSync(join(tmpdir(), 'cake-media-inventory-'));
  try {
    mkdirSync(join(dist, '_astro'));
    writeFileSync(join(dist, 'index.html'), '<img src="/atelier/img/cut-blush.webp"><img src="/atelier/img/cut-blush.webp">');
    writeFileSync(join(dist, '_astro', 'style.css'), '.hero{background-image:url(/atelier/img/hero-wash.webp)}');
    assert.deepEqual(allRefs(dist), new Set(['/atelier/img/cut-blush.webp', '/atelier/img/hero-wash.webp']));
  } finally { rmSync(dist, { recursive: true, force: true }); }
});
