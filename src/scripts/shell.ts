// Shared shell behaviour: saved-count badges, toast, modal sheets (menu and cake detail).
import { SAVED_KEY, designById } from '../data/atelier.ts';
import { createStore, parseSaved } from './storage.ts';

export const store = createStore();
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const getSaved = () => parseSaved(store.get(SAVED_KEY), (id) => !!designById(id));
export const setSaved = (ids: string[]) => { store.set(SAVED_KEY, JSON.stringify(ids)); renderBadges(); };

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
export function openModal(d: HTMLDialogElement) {
  if (d.open) return;
  d.showModal(); document.documentElement.classList.add('c-lock');
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('c-open-now')));
}
export function closeModal(d: HTMLDialogElement, done?: () => void) {
  if (!d.open) return;
  d.classList.remove('c-open-now');
  setTimeout(() => { if (d.classList.contains('c-open-now')) return; d.close(); document.documentElement.classList.remove('c-lock'); done?.(); }, reduced() ? 0 : 260);
}

renderBadges();
addEventListener('storage', renderBadges);
addEventListener('pageshow', renderBadges);

const menu = document.getElementById('menu') as HTMLDialogElement | null;
if (menu) {
  const button = document.getElementById('menu-btn') as HTMLButtonElement;
  const close = () => closeModal(menu, () => button.focus());
  button.addEventListener('click', () => { openModal(menu); menu.querySelector<HTMLElement>('[data-menu-close]')?.focus(); });
  menu.addEventListener('click', (e) => { const t = e.target as Element; if (t.closest('[data-menu-close]') || t === menu || t.classList.contains('c-scrim')) close(); else if (t.closest('a')) document.documentElement.classList.remove('c-lock'); });
  menu.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
}
