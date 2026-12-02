// The on-device inspiration list: shows the chosen photographs. Nothing leaves the device; the enquiry form reads the same list.
import { getSaved } from './shell.ts';
import { MAX_INSPIRATION } from '../data/creations.ts';
import { nearestSavedId } from './saved-focus.ts';

const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')];
const empty = document.getElementById('saved-empty')!, body = document.getElementById('saved-body')!;
const note = document.getElementById('saved-note')!;
const order = cards.map(c => c.dataset.card!);

function render() {
  const saved = getSaved();
  const focused = document.activeElement?.closest<HTMLElement>('[data-card]');
  empty.hidden = saved.length > 0; body.hidden = saved.length === 0;
  for (const c of cards) c.hidden = !saved.includes(c.dataset.card!);
  const message = `${saved.length} of ${MAX_INSPIRATION} chosen. Your choices stay on this device. When online enquiries are open they appear in the enquiry form, where you can describe your theme or add your own pictures.`;
  if (note.textContent !== message) note.textContent = message;
  if (focused?.hidden) { // a removed photograph hands focus to the next remaining one, else the empty-state link
    const next = nearestSavedId(order, saved, focused.dataset.card!);
    (cards.find(c => c.dataset.card === next)?.querySelector<HTMLElement>('.gal-pick') ?? empty.querySelector<HTMLElement>('a'))?.focus();
  }
}
document.addEventListener('cka:saved', render);
addEventListener('pageshow', render);
addEventListener('storage', render);
render();
