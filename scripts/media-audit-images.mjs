// Passed directly to page.evaluate: keep this browser function self-contained.
// Media acceptance intentionally loads deferred sources, regardless of user playback
// preferences. Failures remain in the returned inventory; never substitute a picture.
export async function settleAuditImages() {
  const images = [...document.images];
  for (const img of images) {
    if (img.dataset.src) {
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
    }
    img.loading = 'eager';
  }
  let deadline;
  try {
    await Promise.race([
      Promise.all(images.map(img => img.decode().catch(() => {}))),
      new Promise((_, reject) => { deadline = setTimeout(() => reject(new Error('approved image readiness timed out')), 8000); }),
    ]);
  } finally { clearTimeout(deadline); }
  return images.map(img => {
    const src = img.currentSrc || img.getAttribute('src');
    return { path: src ? new URL(src, location.href).pathname : '[missing-image-source]', ready: img.complete && img.naturalWidth > 0 };
  });
}
