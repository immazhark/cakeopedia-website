// The local moodboard: shows the saved designs. Nothing leaves the device; the enquiry form does not take a design choice (owner, 29 Nov 2026).
import { toggleSave } from './lookbook.ts';
import { getSaved } from './shell.ts';

const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')];
const empty = document.getElementById('saved-empty')!, body = document.getElementById('saved-body')!;
const note = document.getElementById('saved-note')!;

function render() {
  const saved = getSaved();
  empty.hidden = saved.length > 0; body.hidden = saved.length === 0;
  for (const c of cards) c.hidden = !saved.includes(c.dataset.card!);
  note.textContent = `${saved.length} saved design${saved.length === 1 ? '' : 's'}. Favourites stay on this device only. In the enquiry, describe your theme or add photos of what you love.`;
}

document.addEventListener('click', (e) => {
  const un = (e.target as Element).closest<HTMLElement>('[data-unsave]');
  if (un) { toggleSave(un.dataset.unsave!); const next = document.querySelector<HTMLElement>('[data-card]:not([hidden]) .c-open'); (next ?? document.querySelector<HTMLElement>('#saved-empty a'))?.focus(); }
});
document.addEventListener('cka:saved', render);
addEventListener('pageshow', render);
addEventListener('storage', render);
render();
