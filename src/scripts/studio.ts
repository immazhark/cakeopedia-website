// The studio loop is decorative: silent, never starts under reduced motion or Data Saver, always pausable.
import { reduced } from './shell.ts';
import { icons } from './icons.ts';

const v = document.getElementById('studio-video') as HTMLVideoElement | null;
const b = document.getElementById('studio-play') as HTMLButtonElement | null;
if (v && b) {
  const sync = () => { const playing = !v.paused; b.innerHTML = playing ? icons.pause : icons.play; b.setAttribute('aria-label', playing ? 'Pause video' : 'Play video'); };
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  v.addEventListener('error', () => { b.hidden = true; });
  b.addEventListener('click', () => { if (v.paused) v.play().catch(sync); else v.pause(); });
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  if (!reduced() && !saveData) v.play().catch(sync);
  sync();
}
