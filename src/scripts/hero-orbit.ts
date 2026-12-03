const root = document.querySelector<HTMLElement>('[data-orbit]');
if (root) {
  const ring = root.querySelector<HTMLElement>('.c-ring')!;
  const items = [...ring.children] as HTMLElement[];
  const images = [...ring.querySelectorAll('img')];
  const ticks = [...root.querySelectorAll('.c-orb-ticks i')];
  const pause = root.querySelector<HTMLButtonElement>('[data-orb-pause]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData: boolean } }).connection;
  const still = () => reduced.matches || connection?.saveData === true;
  let index = 0, timer = 0, userPaused = false, hovering = false, touching = false, firstSettled = false;
  const front = () => ((index % items.length) + items.length) % items.length;

  // Only the first source is in the initial HTML/preload. On normal connections,
  // load the remaining photographs one at a time after that image settles.
  // Still preferences load additional photographs only on explicit navigation.
  const pending = new Map<number, Promise<void>>();
  const load = (i: number): Promise<void> => {
    const previous = pending.get(i);
    if (previous) return previous;
    const img = images[i]!;
    const ready = new Promise<void>((resolve) => {
      const settle = () => {
        img.removeEventListener('load', settle); img.removeEventListener('error', settle);
        resolve();
      };
      img.addEventListener('load', settle); img.addEventListener('error', settle);
      if (img.dataset.src) {
        img.loading = 'eager'; // just this requested photograph; never the whole ring
        if (img.dataset.srcset) img.srcset = img.dataset.srcset;
        img.src = img.dataset.src;
        delete img.dataset.src; delete img.dataset.srcset;
      }
      if (img.complete && img.hasAttribute('src')) settle();
    });
    pending.set(i, ready);
    return ready;
  };
  let preloading = false;
  const preload = async () => {
    if (preloading) return;
    preloading = true;
    try {
      await load(0);
      for (let i = 1; i < images.length && !still() && !document.hidden; i++) await load(i);
    } finally { preloading = false; }
  };
  const show = () => {
    ring.style.setProperty('--a', String(index));
    const f = front();
    void load(f);
    items.forEach((li, k) => {
      li.toggleAttribute('data-front', k === f);
      li.setAttribute('aria-hidden', String(k !== f));
      ticks[k]?.toggleAttribute('data-on', k === f);
    });
  };
  const go = (delta: number) => { index += delta; show(); };
  const update = () => {
    clearInterval(timer);
    root.toggleAttribute('data-still', still());
    pause.hidden = still();
    const focused = root.contains(document.activeElement);
    const run = firstSettled && !still() && !userPaused && !hovering && !touching && !focused && !document.hidden;
    root.classList.toggle('is-playing', run);
    if (run) timer = window.setInterval(() => go(1), 4200);
    void preload();
  };
  root.querySelector('[data-orb-prev]')!.addEventListener('click', () => { go(-1); update(); });
  root.querySelector('[data-orb-next]')!.addEventListener('click', () => { go(1); update(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); else return;
    e.preventDefault(); update();
  });
  let startX = 0;
  root.addEventListener('touchstart', (e) => { startX = e.touches[0]!.clientX; touching = true; update(); }, { passive: true });
  root.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0]!.clientX - startX;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    touching = false; update();
  }, { passive: true });
  root.addEventListener('touchcancel', () => { touching = false; update(); }, { passive: true });
  root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovering = true; update(); } });
  root.addEventListener('pointerleave', () => { hovering = false; update(); });
  root.addEventListener('focusin', update);
  root.addEventListener('focusout', () => queueMicrotask(update));
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  connection?.addEventListener('change', update);
  pause.addEventListener('click', () => {
    userPaused = !userPaused;
    pause.setAttribute('aria-pressed', String(userPaused));
    pause.setAttribute('aria-label', userPaused ? 'Resume rotation' : 'Pause rotation');
    update();
  });
  show(); update();
  void load(0).then(() => { firstSettled = true; update(); });
  root.setAttribute('data-enhanced', '');
  root.querySelectorAll<HTMLButtonElement>('[data-orb-prev], [data-orb-next]').forEach(b => { b.hidden = false; });
}
