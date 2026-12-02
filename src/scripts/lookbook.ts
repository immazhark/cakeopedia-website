// "Use as inspiration" toggles (reusing the on-device Saved list, capped at three), the image-only photograph viewer
// (own history entry, Esc, arrows, focus return) and the selection summary bar. Nothing here leaves the device.
import { MAX_INSPIRATION } from '../data/creations.ts';
import { closeModal, getSaved, openModal, setSaved, toast } from './shell.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const dlg = document.getElementById('viewer') as HTMLDialogElement | null;
interface Item { id: string; full: string; video: string | undefined; alt: string }
const items = (): Item[] => [...document.querySelectorAll<HTMLElement>('[data-open]')]
  .filter((b) => !b.closest('[hidden]'))
  .map((b) => ({ id: b.dataset.open!, full: b.dataset.full!, video: b.dataset.video, alt: b.querySelector('img')?.alt ?? '' }));
let idx = 0, list: Item[] = [], opener: HTMLElement | null = null, closing = false;

/** An image can fail before any listener exists, so check the settled state first, then listen. */
function watchImages() {
  document.querySelectorAll<HTMLImageElement>('.gal-open img').forEach((img) => {
    const box = img.parentElement!.closest<HTMLElement>('.gal-open')!;
    const ok = () => box.classList.add('c-ld');
    const fail = () => box.classList.add('c-ld', 'c-fail');
    if (img.complete) { img.naturalWidth > 0 ? ok() : fail(); return; }
    img.addEventListener('load', ok, { once: true }); img.addEventListener('error', fail, { once: true });
  });
}

const selectedText = (n: number) => `${n} of ${MAX_INSPIRATION} chosen as inspiration`;
function sync() {
  const saved = getSaved();
  document.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', String(saved.includes(b.dataset.pick!))));
  document.querySelectorAll<HTMLElement>('[data-selbar]').forEach((bar) => { bar.hidden = saved.length === 0; bar.querySelector('[data-selbar-text]')!.textContent = saved.length ? selectedText(saved.length) : ''; });
  if (dlg?.open && list[idx]) $('viewer-pick').setAttribute('aria-pressed', String(saved.includes(list[idx]!.id)));
}

/** Returns whether the photograph is now selected. A fourth selection is refused with a clear message, never silently dropped. */
export function toggleSave(id: string): boolean {
  const saved = getSaved(), i = saved.indexOf(id);
  if (i < 0 && saved.length >= MAX_INSPIRATION) {
    notify(`You can choose up to ${MAX_INSPIRATION} inspiration photographs. Remove one to change your choice.`, false);
    return false;
  }
  if (i > -1) saved.splice(i, 1); else saved.push(id);
  const persisted = setSaved(saved);
  notify(persisted ? (i > -1 ? 'Removed from your inspiration' : 'Added to your inspiration') : (i > -1 ? 'Removed for this page only. Browser storage is unavailable.' : 'Added for this page only. Browser storage is unavailable.'), persisted);
  sync();
  document.dispatchEvent(new CustomEvent('cka:saved'));
  return i < 0;
}
/** Native dialogs sit in the top layer, so feedback outside them would be hidden and inert. */
function notify(message: string, persisted: boolean) {
  if (dlg?.open) { const s = $('viewer-status'); s.textContent = message; s.dataset.persisted = String(persisted); } else toast(message);
}

function fill() {
  const it = list[idx]!, stage = $('viewer-stage'), video = $<HTMLVideoElement>('viewer-video');
  $('viewer-photo-status').textContent = ''; $('viewer-status').textContent = ''; delete $('viewer-status').dataset.persisted;
  stage.replaceChildren(); video.pause(); video.hidden = !it.video;
  if (it.video) { video.poster = it.full; video.setAttribute('aria-label', it.alt); video.src = it.video; stage.hidden = true; }
  else {
    // A fresh element per photograph, so a late load from another photograph can never replace this one. Never substitute a different cake.
    const img = document.createElement('img'); img.id = 'viewer-img'; img.alt = it.alt; img.decoding = 'async'; img.dataset.photoState = 'loading'; stage.hidden = false;
    const settle = (ready: boolean) => {
      if (!img.isConnected) return;
      img.dataset.photoState = ready ? 'ready' : 'unavailable';
      $('viewer-photo-status').textContent = ready ? '' : 'Photo temporarily unavailable. You can still browse other photographs.';
    };
    img.addEventListener('load', () => settle(img.naturalWidth > 0)); img.addEventListener('error', () => settle(false));
    img.src = it.full; stage.append(img);
  }

  $('viewer-count').textContent = `${idx + 1} of ${list.length}`;
  $('viewer-announce').textContent = `Photograph ${idx + 1} of ${list.length}`;
  sync();
}
function show(id: string) {
  if (!dlg) return;
  list = items(); const i = list.findIndex((x) => x.id === id); if (i < 0) return;
  idx = i;
  const fresh = !dlg.open;
  if (fresh) { const active = document.activeElement as HTMLElement | null; opener ??= active && active !== document.body ? active : document.querySelector<HTMLElement>(`[data-open="${id}"]`); }
  fill(); closing = false; openModal(dlg); sync(); // sync after opening: the toggle state is only written while the dialog is open
  if (fresh) $('viewer-close').focus();
}
const pushed = () => (history.state as { photo?: string } | null)?.photo !== undefined;
function hide() {
  closing = false;
  if (dlg?.open) closeModal(dlg, () => {
    $<HTMLVideoElement>('viewer-video').pause();
    const target = opener?.isConnected && opener.getClientRects().length ? opener : document.getElementById('main');
    try { target?.focus({ preventScroll: true }); } catch { /* opener gone */ }
    opener = null;
  });
}
/** Back closes the viewer first because it owns a history entry. A deep link has none, so it replaces the hash instead. */
function requestClose() { if (closing) return; closing = true; if (pushed()) history.back(); else { history.replaceState(history.state, '', location.pathname + location.search); hide(); } }
function page(delta: number) { idx = (idx + delta + list.length) % list.length; fill(); history.replaceState(pushed() ? { ...history.state, photo: list[idx]!.id } : history.state, '', `#photo-${list[idx]!.id}`); }

document.addEventListener('click', (e) => {
  const t = e.target as Element;
  const open = t.closest<HTMLElement>('[data-open]');
  if (open && dlg) { opener = open; history.pushState({ photo: open.dataset.open }, '', `#photo-${open.dataset.open}`); show(open.dataset.open!); return; }
  const pick = t.closest<HTMLElement>('[data-pick]'); if (pick) toggleSave(pick.dataset.pick!);
});
if (dlg) {
  dlg.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-dlg-close]')) requestClose(); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); requestClose(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); page(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); page(1); } });
  $('viewer-prev').addEventListener('click', () => page(-1));
  $('viewer-next').addEventListener('click', () => page(1));
  $('viewer-pick').addEventListener('click', () => toggleSave(list[idx]!.id));
  const fromHash = () => { const m = /^#photo-([a-z0-9-]+)$/.exec(location.hash); if (m && document.querySelector(`[data-open="${m[1]}"]`)) show(m[1]!); else hide(); };
  addEventListener('popstate', fromHash);
  fromHash();
}
watchImages(); sync();
addEventListener('pageshow', sync);
addEventListener('storage', sync);
document.addEventListener('cka:saved', sync);
