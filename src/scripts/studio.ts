// Approved studio clips: attach the media source only when playback is needed. The poster and layout are unchanged.
import { reduced } from './shell.ts';
import { icons } from './icons.ts';

const v = document.getElementById('studio-video') as HTMLVideoElement | null;
const b = document.getElementById('studio-play') as HTMLButtonElement | null;
const root = document.querySelector<HTMLElement>('.c-studio');
if (v && b && root) {
  const clips = JSON.parse(root.dataset.clips ?? '[]') as { title: string; src: string; poster: string }[];
  let selected = clips[0], userPaused = false, visible = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
  const autoAllowed = () => !reduced() && connection?.saveData !== true && !document.hidden;
  const sync = () => { const playing = !v.paused; b.innerHTML = playing ? icons.pause : icons.play; b.setAttribute('aria-label', playing ? 'Pause video' : 'Play video'); };
  const play = () => {
    if (!selected || document.hidden) return;
    if (v.getAttribute('src') !== selected.src) v.src = selected.src;
    void v.play().catch(sync);
  };
  const reconcile = () => { if (visible && autoAllowed() && !userPaused) play(); else v.pause(); };
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  v.addEventListener('error', sync); // keep the control available to retry or choose the other clip
  b.addEventListener('click', () => {
    if (v.paused) { userPaused = false; play(); }
    else { userPaused = true; v.pause(); }
  });
  root.querySelectorAll<HTMLButtonElement>('[data-clip]').forEach(chip => chip.addEventListener('click', () => {
    const next = clips[Number(chip.dataset.clip)];
    if (!next || next === selected) return;
    const wasPlaying = !v.paused;
    v.pause(); selected = next;
    v.removeAttribute('src'); v.poster = next.poster; v.setAttribute('aria-label', next.title); v.load();
    root.querySelectorAll('[data-clip]').forEach(o => o.setAttribute('aria-pressed', String(o === chip)));
    if (wasPlaying) play(); else sync();
  }));
  // No IntersectionObserver means explicit playback only, rather than an unbounded off-screen transfer.
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
    const nextVisible = !!e?.isIntersecting && e.intersectionRatio >= 0.35;
    if (nextVisible === visible) return;
    visible = nextVisible; reconcile();
  }, { threshold: 0.35 }).observe(v);
  document.addEventListener('visibilitychange', reconcile);
  motion.addEventListener('change', reconcile);
  connection?.addEventListener?.('change', reconcile);
  sync();
}
