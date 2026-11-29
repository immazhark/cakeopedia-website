// The local moodboard: shows the saved designs, lets the visitor choose which to carry into an enquiry. Nothing leaves the device.
import { DRAFT_KEY } from '../data/atelier.ts';
import { toggleSave } from './lookbook.ts';
import { getSaved, store } from './shell.ts';
import { blankState, restoreDraft, serializeDraft } from './wizard-logic.ts';

const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')];
const empty = document.getElementById('saved-empty')!, body = document.getElementById('saved-body')!;
const note = document.getElementById('saved-note')!, start = document.getElementById('start-enq') as HTMLButtonElement;
const picked = new Set<string>(getSaved()); // every saved design starts selected; the choice is this visit only

function render() {
  const saved = getSaved();
  for (const id of [...picked]) if (!saved.includes(id)) picked.delete(id);
  for (const id of saved) if (!seen.has(id)) { seen.add(id); picked.add(id); }
  empty.hidden = saved.length > 0; body.hidden = saved.length === 0;
  for (const c of cards) {
    c.hidden = !saved.includes(c.dataset.card!);
    c.querySelector('[data-sel]')!.setAttribute('aria-pressed', String(picked.has(c.dataset.card!)));
  }
  const n = picked.size;
  note.textContent = `${n} of ${saved.length} selected for your enquiry. Favourites are saved on this device only.`;
  start.textContent = `Start enquiry with ${n} design${n === 1 ? '' : 's'}`;
  start.disabled = n === 0;
}
const seen = new Set<string>(getSaved());

document.addEventListener('click', (e) => {
  const t = e.target as Element;
  const sel = t.closest<HTMLElement>('[data-sel]');
  if (sel) { const id = sel.dataset.sel!; if (picked.has(id)) picked.delete(id); else picked.add(id); render(); return; }
  const un = t.closest<HTMLElement>('[data-unsave]');
  if (un) { toggleSave(un.dataset.unsave!); const next = document.querySelector<HTMLElement>('[data-card]:not([hidden]) .c-open'); (next ?? document.querySelector<HTMLElement>('#saved-empty a'))?.focus(); }
});
start.addEventListener('click', () => {
  const s = { ...restoreDraft(store.get(DRAFT_KEY), blankState()) };
  s.sel = getSaved().filter((id) => picked.has(id)); s.step = 1;
  store.set(DRAFT_KEY, serializeDraft(s));
  location.assign('/enquiry/');
});
document.addEventListener('cka:saved', render);
addEventListener('pageshow', render);
render();
