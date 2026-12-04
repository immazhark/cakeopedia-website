const root = document.querySelector<HTMLElement>('[data-orbit]');
if (root) {
  const ring = root.querySelector<HTMLElement>('.c-ring')!;
  const items = [...ring.children] as HTMLElement[];
  const images = [...ring.querySelectorAll('img')];
  const dotBar = root.querySelector<HTMLElement>('.c-orb-ticks')!;
  const dots = [...dotBar.querySelectorAll<HTMLButtonElement>('button')];
  const pause = root.querySelector<HTMLButtonElement>('[data-orb-pause]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData: boolean } }).connection;
  const still = () => reduced.matches || connection?.saveData === true;
  let index = 0, timer = 0, userPaused = false, hovering = false, touching = false, firstSettled = false, dir = 1;
  const failed = new Set<number>(); // photographs that failed twice: skipped, never retried again
  const front = () => ((index % items.length) + items.length) % items.length;

  // Only the first source is in the initial HTML/preload. On normal connections,
  // load the remaining photographs one at a time after that image settles.
  // Still preferences load additional photographs only on explicit navigation.
  const pending = new Map<number, Promise<boolean>>();
  const load = (i: number): Promise<boolean> => {
    const previous = pending.get(i);
    if (previous) return previous;
    const img = images[i]!, li = items[i]!;
    const ready = new Promise<boolean>((resolve) => {
      let tries = 0;
      const done = () => { img.removeEventListener('load', ok); img.removeEventListener('error', bad); };
      const ok = () => { done(); li.removeAttribute('data-failed'); resolve(true); };
      const bad = () => {
        li.setAttribute('data-failed', ''); // never show a broken photograph
        if (tries++ < 1) { setTimeout(retry, 1500); return; } // one bounded retry
        done(); failed.add(i); dots[i]!.hidden = true; resolve(false);
      };
      const retry = () => {
        const src = img.getAttribute('src')!, srcset = img.getAttribute('srcset');
        img.removeAttribute('srcset'); img.removeAttribute('src');
        if (srcset) img.srcset = srcset;
        img.src = src;
      };
      img.addEventListener('load', ok); img.addEventListener('error', bad);
      if (img.dataset.src) {
        img.loading = 'eager'; // just this requested photograph; never the whole ring
        if (img.dataset.srcset) img.srcset = img.dataset.srcset;
        img.src = img.dataset.src;
        delete img.dataset.src; delete img.dataset.srcset;
      }
      if (img.complete && img.hasAttribute('src')) (img.naturalWidth ? ok : bad)();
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
    void load(f).then((ok) => {
      if (ok || f !== front()) return;
      if (failed.size < items.length) go(dir); else { root.setAttribute('data-failed', ''); update(); }
    });
    items.forEach((li, k) => {
      li.toggleAttribute('data-front', k === f);
      li.setAttribute('aria-hidden', String(k !== f));
      const dot = dots[k]!;
      dot.toggleAttribute('data-on', k === f);
      dot.hidden = failed.has(k);
      if (k === f) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current');
    });
  };
  const go = (delta: number) => {
    dir = Math.sign(delta) || dir;
    index += delta;
    for (let n = 0; failed.has(front()) && n < items.length; n++) index += dir;
    show();
  };
  const update = () => {
    clearInterval(timer);
    root.toggleAttribute('data-still', still());
    pause.hidden = still();
    const focused = root.contains(document.activeElement);
    const run = firstSettled && !root.hasAttribute('data-failed') && !still() && !userPaused && !hovering && !touching && !focused && !document.hidden;
    root.classList.toggle('is-playing', run);
    if (run) timer = window.setInterval(() => go(1), 4200);
    void preload();
  };
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); else return;
    e.preventDefault(); update();
  });
  dots.forEach((dot, i) => dot.addEventListener('click', () => {
    const n = items.length;
    let delta = i - front();
    if (delta > n / 2) delta -= n; else if (delta < -n / 2) delta += n;
    if (delta) go(delta);
    update();
  }));
  // Keep the angle small without a visible jump: at rest, a whole-turn offset looks identical.
  ring.addEventListener('transitionend', (e) => {
    if (e.target !== ring || index === front()) return;
    index = front();
    ring.style.transition = 'none';
    ring.style.setProperty('--a', String(index));
    void ring.offsetWidth;
    ring.style.transition = '';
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
  root.tabIndex = 0; // focusable only once the keys and buttons actually work
  root.setAttribute('aria-describedby', 'orbit-hint');
  dotBar.hidden = false;
  root.setAttribute('data-enhanced', '');
}
