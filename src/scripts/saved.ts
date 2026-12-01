// The local moodboard: shows the saved designs. Nothing leaves the device; the enquiry form does not take a design choice (owner, 29 Nov 2026).
import { toggleSave } from './lookbook.ts';
import { getSaved } from './shell.ts';
import { nearestSavedId } from './saved-focus.ts';

const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')];
const empty = document.getElementById('saved-empty')!, body = document.getElementById('saved-body')!;
const note = document.getElementById('saved-note')!;
const order = cards.map(c => c.dataset.card!);

function focusAfterRemoval(id: string, saved = getSaved()) {
  const next = nearestSavedId(order, saved, id);
  const target = cards.find(c => c.dataset.card === next)?.querySelector<HTMLElement>('.c-open') ?? empty.querySelector<HTMLElement>('a');
  target?.focus();
}

function render() {
  const saved = getSaved();
  const focusedCard = document.activeElement?.closest<HTMLElement>('[data-card]');
  empty.hidden = saved.length > 0; body.hidden = saved.length === 0;
  for (const c of cards) c.hidden = !saved.includes(c.dataset.card!);
  const message = `${saved.length} saved design${saved.length === 1 ? '' : 's'}. Favourites stay on this device only. When online enquiries are open, describe your theme or add up to three inspiration pictures.`;
  if (note.textContent !== message) note.textContent = message;
  if (focusedCard?.hidden) focusAfterRemoval(focusedCard.dataset.card!, saved);
}

document.addEventListener('click', (e) => {
  const un = (e.target as Element).closest<HTMLElement>('[data-unsave]');
  if (un) { const id = un.dataset.unsave!; toggleSave(id); focusAfterRemoval(id); }
});
document.addEventListener('cka:saved', render);
addEventListener('pageshow', render);
addEventListener('storage', render);
render();
