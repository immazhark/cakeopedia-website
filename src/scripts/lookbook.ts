// Hearts, the cake detail sheet (own history entry, Esc, arrows, focus return) and the image-failure fallback.
import { designs, imageOf, srcsetOf, designById } from '../data/atelier.ts';
import { closeModal, getSaved, openModal, setSaved, toast } from './shell.ts';

/** M1: an image can fail before any listener exists, so check the settled state first, then listen. */
function watchImages() {
  document.querySelectorAll<HTMLImageElement>('.c-open img').forEach((img) => {
    const box = img.parentElement!;
    const ok = () => box.classList.add('c-ld');
    const fail = () => box.classList.add('c-ld', 'c-fail');
    if (img.complete) { img.naturalWidth > 0 ? ok() : fail(); return; }
    img.addEventListener('load', ok, { once: true }); img.addEventListener('error', fail, { once: true });
  });
}

function syncHearts() {
  const saved = getSaved();
  document.querySelectorAll<HTMLElement>('[data-heart]').forEach((b) => b.setAttribute('aria-pressed', String(saved.includes(b.dataset.heart!))));
  if (dlg?.open) $('detail-heart').setAttribute('aria-pressed', String(saved.includes(designs[idx]!.id)));
}
export function toggleSave(id: string) {
  const saved = getSaved(); const i = saved.indexOf(id);
  if (i > -1) saved.splice(i, 1); else saved.push(id);
  const persisted = setSaved(saved); syncHearts();
  const message = persisted
    ? (i > -1 ? 'Removed from your moodboard' : 'Saved to your moodboard')
    : (i > -1 ? 'Removed for this page only. Browser storage is unavailable.' : 'Saved for this page only. Browser storage is unavailable.');
  // Native dialogs are in the top layer; feedback outside them is visually obscured and inert.
  if (dlg?.open) {
    const status = $('detail-save-status');
    status.textContent = message;
    status.dataset.persisted = String(persisted);
  } else toast(message);
  document.querySelectorAll<HTMLElement>(`[data-heart="${id}"]`).forEach((b) => { b.classList.add('c-pop'); setTimeout(() => b.classList.remove('c-pop'), 220); });
  document.dispatchEvent(new CustomEvent('cka:saved'));
}

const dlg = document.getElementById('detail') as HTMLDialogElement | null;
let idx = 0, opener: HTMLElement | null = null, closing = false, expansionFocused = false;
const wide = matchMedia('(min-width:1024px)');
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function syncExpansion() {
  const expanded = $('detail-info').classList.contains('c-exp');
  $('detail-more').inert = !wide.matches && !expanded;
  $('detail-exp').setAttribute('aria-expanded', String(expanded || wide.matches));
  // A breakpoint can hide the focused expansion button before the media-query event fires.
  if (dlg?.open && wide.matches && (expansionFocused || document.activeElement === $('detail-exp'))) $('detail-close').focus({ preventScroll: true });
}
function fillDetail() {
  if (!dlg) return;
  const d = designs[idx]!;
  // Give each design its own image element so a late load/error from another design cannot
  // overwrite the current photo or announce the wrong failure. Never substitute a different cake.
  const previous = $<HTMLImageElement>('detail-img'), status = $('detail-photo-status');
  const img = document.createElement('img');
  img.id = previous.id; img.alt = d.alt; img.width = d.w; img.height = 1400;
  img.decoding = 'async'; img.loading = 'eager'; img.style.objectPosition = d.pos;
  img.dataset.photoState = 'loading'; status.textContent = '';
  const settle = (ready: boolean) => {
    if (document.getElementById(img.id) !== img) return;
    img.dataset.photoState = ready ? 'ready' : 'unavailable';
    status.textContent = ready ? '' : 'Photo temporarily unavailable. You can still browse other designs.';
  };
  img.addEventListener('load', () => settle(img.naturalWidth > 0));
  img.addEventListener('error', () => settle(false));
  previous.replaceWith(img);
  img.sizes = '(min-width: 1024px) 55vw, 100vw';
  img.srcset = srcsetOf(d); img.src = imageOf(d);
  $('detail-title').textContent = d.name; $('detail-desc').textContent = d.desc;
  $('detail-save-status').textContent = '';
  delete $('detail-save-status').dataset.persisted;
  $('detail-count').textContent = `${idx + 1} of ${designs.length}`;
  $('detail-announcement').textContent = `${d.name}, ${idx + 1} of ${designs.length}`;
  const h = $('detail-heart'); h.setAttribute('aria-pressed', String(getSaved().includes(d.id))); h.setAttribute('aria-label', `Save ${d.name} to moodboard`);
}
function show(id: string) {
  if (!dlg) return;
  const i = designs.findIndex((d) => d.id === id); if (i < 0) return;
  idx = i; fillDetail();
  const fresh = !dlg.open;
  if (fresh) {
    const active = document.activeElement as HTMLElement | null;
    opener ??= active && active !== document.body ? active : document.querySelector<HTMLElement>(`[data-open="${id}"]`) ?? document.getElementById('main');
    $('detail-info').classList.remove('c-exp');
  }
  closing = false; syncExpansion(); openModal(dlg);
  if (fresh) $('detail-close').focus();
}
const pushed = () => (history.state as { cake?: string } | null)?.cake !== undefined;
function hide() {
  closing = false;
  if (dlg?.open) closeModal(dlg, () => {
    const target = opener?.isConnected && opener.getClientRects().length ? opener : document.getElementById('main');
    try { target?.focus({ preventScroll: true }); } catch { /* opener gone */ }
    opener = null;
  });
}
/** Back always closes the sheet first because the sheet owns a history entry. A deep link has none, so it replaces the hash instead. */
function requestClose() { if (closing) return; closing = true; if (pushed()) history.back(); else { history.replaceState(history.state, '', location.pathname + location.search); hide(); } }
function page(delta: number) { idx = (idx + delta + designs.length) % designs.length; fillDetail(); history.replaceState(pushed() ? { ...history.state, cake: designs[idx]!.id } : history.state, '', `#cake-${designs[idx]!.id}`); }

document.addEventListener('click', (e) => {
  const t = e.target as Element;
  const open = t.closest<HTMLElement>('[data-open]');
  if (open && dlg) { opener = open; history.pushState({ cake: open.dataset.open }, '', `#cake-${open.dataset.open}`); show(open.dataset.open!); return; }
  const heart = t.closest<HTMLElement>('[data-heart]'); if (heart) toggleSave(heart.dataset.heart!);
});
if (dlg) {
  dlg.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-dlg-close]')) requestClose(); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); requestClose(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); page(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); page(1); } });
  $('detail-prev').addEventListener('click', () => page(-1));
  $('detail-next').addEventListener('click', () => page(1));
  $('detail-heart').addEventListener('click', () => toggleSave(designs[idx]!.id));
  $('detail-exp').addEventListener('click', () => { $('detail-info').classList.toggle('c-exp'); syncExpansion(); });
  dlg.addEventListener('focusin', e => { expansionFocused = e.target === $('detail-exp'); });
  wide.addEventListener('change', syncExpansion);
  $('detail-enq').addEventListener('click', () => { history.replaceState(null, '', location.pathname + location.search); });
  const fromHash = () => { const m = /^#cake-([a-z0-9-]+)$/.exec(location.hash); if (m && designById(m[1]!)) show(m[1]!); else hide(); };
  addEventListener('popstate', fromHash);
  fromHash();
}
watchImages(); syncHearts();
addEventListener('pageshow', syncHearts);
addEventListener('storage', syncHearts);
document.addEventListener('cka:saved', syncHearts);
