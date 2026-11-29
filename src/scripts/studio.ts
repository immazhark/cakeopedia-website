// The studio loops are decorative: silent, never start under reduced motion or Data Saver, always pausable.
import { reduced } from './shell.ts';
import { icons } from './icons.ts';

const v = document.getElementById('studio-video') as HTMLVideoElement | null;
const b = document.getElementById('studio-play') as HTMLButtonElement | null;
const root = document.querySelector<HTMLElement>('.c-studio');
if (v && b && root) {
  const clips = JSON.parse(root.dataset.clips ?? '[]') as { title: string; note: string; src: string; poster: string }[];
  const sync = () => { const playing = !v.paused; b.innerHTML = playing ? icons.pause : icons.play; b.setAttribute('aria-label', playing ? 'Pause video' : 'Play video'); };
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const play = () => v.play().catch(sync);
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  v.addEventListener('error', () => { b.hidden = true; });
  b.addEventListener('click', () => { if (v.paused) void play(); else v.pause(); });
  root.querySelectorAll<HTMLButtonElement>('[data-clip]').forEach((chip) => chip.addEventListener('click', () => {
    const c = clips[Number(chip.dataset.clip)]; if (!c) return;
    const wasPlaying = !v.paused;
    v.src = c.src; v.poster = c.poster; v.setAttribute('aria-label', c.title); b.hidden = false;
    document.getElementById('clip-note')!.textContent = c.note;
    root.querySelectorAll('[data-clip]').forEach((o) => o.setAttribute('aria-pressed', String(o === chip)));
    if (wasPlaying || (!reduced() && !saveData && !v.paused)) void play(); else sync();
  }));
  // Play only while on screen (and never after the visitor paused it): an off-screen loop would decode video for nothing.
  let userPaused = false, visible = false;
  b.addEventListener('click', () => { userPaused = v.paused; });
  const auto = !reduced() && !saveData;
  if (auto && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible && !userPaused) void play(); else if (!visible) v.pause(); }, { threshold: 0.35 }).observe(v);
  else if (auto) void play();
  sync();
}
