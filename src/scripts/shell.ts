// Shared shell behaviour: saved-count badges, toast, modal sheets (menu and photograph viewer).
import { SAVED_KEY } from '../data/atelier.ts';
import { isCreation, MAX_INSPIRATION } from '../data/creations.ts';
import { createStore, parseSaved } from './storage.ts';
import { navigatesHere } from './menu-navigation.ts';

export const store = createStore();
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The saved list is the inspiration selection: validated gallery photo ids only, never more than the combined limit. */
export const getSaved = () => parseSaved(store.get(SAVED_KEY), isCreation).slice(0, MAX_INSPIRATION);
export const setSaved = (ids: string[]) => { const persisted = store.set(SAVED_KEY, JSON.stringify(ids)); renderBadges(); return persisted; };

export function renderBadges() {
  const n = getSaved().length;
  document.querySelectorAll<HTMLElement>('[data-saved-badge]').forEach((b) => { b.hidden = n === 0; b.textContent = String(n); b.setAttribute('aria-label', `${n} saved`); });
}

let timer = 0;
export function toast(message: string) {
  const t = document.getElementById('toast'); if (!t) return;
  t.textContent = message; t.classList.add('c-on');
  clearTimeout(timer); timer = window.setTimeout(() => t.classList.remove('c-on'), 2400);
}

/** Native <dialog> gives the focus trap, inert page and focus return; this adds the slide/fade and the scroll lock. */
const transitions = new WeakMap<HTMLDialogElement, number>();
const nextTransition = (d: HTMLDialogElement) => { const n = (transitions.get(d) ?? 0) + 1; transitions.set(d,n); return n; };
export function openModal(d: HTMLDialogElement) {
  const generation = nextTransition(d);
  if (!d.open) d.showModal();
  d.scrollTop = 0; // showModal() focuses the first control and scrolls the off-screen sheet into view, which pops it in before the slide
  document.documentElement.classList.add('c-lock');
  void d.offsetHeight; // commit the off-screen start state so iOS Safari animates from it instead of jumping
  if (reduced()) d.classList.add('c-open-now');
  else requestAnimationFrame(() => requestAnimationFrame(() => {
    if (d.open && transitions.get(d) === generation) d.classList.add('c-open-now');
  }));
}
export function closeModal(d: HTMLDialogElement, done?: () => void, immediate = false) {
  if (!d.open) return;
  const generation = nextTransition(d);
  d.classList.remove('c-open-now');
  const finish = () => {
    if (!d.open || transitions.get(d) !== generation) return;
    d.close();
    if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('c-lock');
    done?.();
  };
  if (immediate || reduced()) finish(); else setTimeout(finish, 260);
}

renderBadges();
addEventListener('storage', renderBadges);
addEventListener('pageshow', renderBadges);

const menu = document.getElementById('menu') as HTMLDialogElement | null;
if (menu) {
  const button = document.getElementById('menu-btn') as HTMLButtonElement;
  const desktop = matchMedia('(min-width:1024px)');
  const restoreFocus = () => (desktop.matches ? document.querySelector<HTMLElement>('.c-brand') : button)?.focus({ preventScroll: true });
  const close = (immediate = false) => closeModal(menu, restoreFocus, immediate);
  button.addEventListener('click', () => { if (!desktop.matches) { openModal(menu); menu.querySelector<HTMLElement>('[data-menu-close]')?.focus({ preventScroll: true }); } }); // the sheet starts off-screen; a scrolling focus() would snap it into view before the slide
  menu.addEventListener('click', (e) => {
    const t = e.target as Element;
    if (t.closest('[data-menu-close]') || t === menu || t.classList.contains('c-scrim')) { close(); return; }
    const link = t.closest<HTMLAnchorElement>('a[href]');
    // Do not leave a native modal open with an unlocked page, or cache it during navigation.
    if (link && navigatesHere(e, link.target, link.hasAttribute('download'))) close(true);
  });
  menu.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  desktop.addEventListener('change', () => { if (desktop.matches && menu.open) close(true); });
  addEventListener('pageshow', e => { if (e.persisted && menu.open) close(true); });
}
