// Enquiry form behaviour over the Worker contract (docs/enquiry-contract.md):
//   Turnstile token -> (first photo) POST /api/uploads opens an hour-long upload session for X-Submission-Id -> more photos / DELETE
//   -> POST /api/enquiries {submissionId, ..., attachmentIds, botToken}: validated, replay-checked, D1 + outbox, then 201/200 {reference}.
// The same submissionId is reused for every retry, so a lost response is replay-safe. Confirmation appears only after that success.
import { icons } from './icons.ts';
import { getSaved, setSaved } from './shell.ts';
import { creations, MAX_INSPIRATION } from '../data/creations.ts';
import { servingChoices } from '../data/serving.ts';
import { clearDraft, clearThumbs, delThumb, FIELDS, getThumb, loadDraft, putThumb, saveDraft, sweepThumbs } from './enquiry-draft.ts';
import { isSpecialtyFlavour, SPECIALTY_FLAVOUR_CENTS } from '../data/pricing.ts';
import { buildPayload, blankState, todayChicago, validate, publishedFlavourNames, receiptReference, stripControls, NOT_SURE, type ContactKind, type Errors, type FormState } from './wizard-logic.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const root = $('wiz'), form = $<HTMLFormElement>('wiz-form'), status = $('wiz-status');
let flavours = JSON.parse(root.dataset.flavours ?? '[]') as string[];
let submissionAttempted = false;
const SID = 'cakeopedia-enquiry-sid';
const sidStore = { get: () => { try { return sessionStorage.getItem(SID); } catch { return null; } }, set: (v: string) => { try { sessionStorage.setItem(SID, v); } catch { /* memory copy below */ } }, del: () => { try { sessionStorage.removeItem(SID); } catch { /* ignore */ } } };
void sweepThumbs();
const draft = loadDraft(); // answers and photo ids kept for this tab while the customer browses the galleries (see enquiry-draft.ts)
let submissionId = draft?.sid ?? sidStore.get() ?? crypto.randomUUID(); sidStore.set(submissionId);

// ---------- state (the DOM is never re-rendered, so a recoverable error keeps everything the customer typed) ----------
const s: FormState = blankState();
const photos: { id: string; url: string }[] = [];
let site: string[] = getSaved(); // gallery photographs chosen as inspiration: stable ids only, validated again by the Worker
const total = () => photos.length + site.length;
let busy = false, botToken = '', widget: string | undefined, botLoading: Promise<void> | undefined;
let uploadSession = !!draft?.photos.length, sessionAt: number | null = draft?.sessionAt ?? null, pendingBlob: Blob | null = null;
type PhotoActivity = 'Adding photo…' | 'Removing photo…';
let photoActivity: PhotoActivity | null = null;
const q = <T extends HTMLElement>(sel: string, scope: ParentNode = form) => scope.querySelector<T>(sel)!;

// ---------- small DOM helpers (textContent only) ----------
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function errNode(msg: string, key: string) { const p = h('p', 'c-err'); p.id = `err-${key}`; p.setAttribute('role', 'alert'); const i = h('span'); i.innerHTML = icons.warn; const t = h('span', '', msg); p.append(i, t); return p; }
const fieldOf: Record<string, string> = { date: 'f-date', size: 'f-size', serv: 'f-serv', servings: 'f-servings', flavour: 'f-flavour', theme: 'f-theme', notes: 'f-notes', name: 'f-name', contact: 'f-contact', ack: 'f-ack' };
function setError(key: string, msg: string | undefined) {
  const slot = form.querySelector<HTMLElement>(`[data-err="${key}"]`); if (!slot) return;
  slot.replaceChildren(); const input = fieldOf[key] ? $(fieldOf[key]!) : null;
  const errId = `err-${key}`;
  if (input) {
    const descriptions = (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id && id !== errId);
    if (msg) { input.setAttribute('aria-invalid', 'true'); descriptions.push(errId); }
    else input.removeAttribute('aria-invalid');
    if (descriptions.length) input.setAttribute('aria-describedby', descriptions.join(' '));
    else input.removeAttribute('aria-describedby');
  }
  if (msg) slot.append(errNode(msg, key));
}
const clear = (...keys: string[]) => keys.forEach((k) => setError(k, undefined));
/** Shows every error and focuses the first invalid control. */
function showErrors(e: Errors) {
  let first: HTMLElement | null = null;
  for (const slot of form.querySelectorAll<HTMLElement>('[data-err]')) { const k = slot.dataset.err!, msg = (e as Record<string, string | undefined>)[k]; setError(k, msg); if (msg && !first) first = fieldOf[k] ? $(fieldOf[k]!) : slot; }
  if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'auto' }); }
}
function readForm() {
  s.date = $<HTMLInputElement>('f-date').value; s.size = $<HTMLSelectElement>('f-size').value; s.serv = $<HTMLSelectElement>('f-serv').value; s.servings = $<HTMLInputElement>('f-servings').value; s.flavour = $<HTMLSelectElement>('f-flavour').value;
  s.theme = stripControls($<HTMLInputElement>('f-theme').value); s.notes = stripControls($<HTMLTextAreaElement>('f-notes').value); s.name = stripControls($<HTMLInputElement>('f-name').value);
  s.contact = stripControls($<HTMLInputElement>('f-contact').value); s.ack = $<HTMLInputElement>('f-ack').checked; s.photos = total();
}
const kindCfg = { email: ['Email address', 'email', 'email', 'email'], phone: ['Phone or text number', 'tel', 'tel', 'tel'], instagram: ['Instagram handle', 'text', 'off', 'text'] } as const;
function syncKind() {
  const [label, type, ac, mode] = kindCfg[s.kind]; $('contact-l').textContent = label; const c = $<HTMLInputElement>('f-contact'); c.type = type; c.autocomplete = ac; c.inputMode = mode;
  form.querySelectorAll<HTMLElement>('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', String(s.kind === b.dataset.kind)));
}
function setNextLabel() { const n = $('btn-next'); n.replaceChildren(); if (busy) { n.append(h('span', 'c-spin'), document.createTextNode('Sending…')); } else n.textContent = 'Send enquiry'; }

// ---------- Turnstile (explicit render; single-use tokens, reset after every attempt that is not a success) ----------
// One widget, mounted when the customer first touches the form (never on page load), reused for the first photo and for sending.
type TS = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void };
const ts = () => (window as unknown as { turnstile: TS }).turnstile;
const botMsg = (m: string, retry = false) => { setError('bot', m || undefined); $('bot-retry').hidden = !retry; };
const loadTurnstile = () => (botLoading ??= new Promise<void>((ok, no) => {
  const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true;
  sc.onload = () => ok(); sc.onerror = () => { sc.remove(); botLoading = undefined; no(new Error('load')); }; document.head.append(sc);
}));
async function mountBot() {
  botToken = ''; botMsg('');
  try {
    await loadTurnstile();
    if (widget !== undefined) { try { ts().remove(widget); } catch { /* already gone */ } widget = undefined; }
    widget = ts().render($('bot-w'), {
      sitekey: root.dataset.sitekey, action: 'enquiry', size: 'flexible', theme: 'light', 'response-field': false,
      callback: (t: string) => { botToken = t; botMsg(''); resumePendingPhoto(); },
      'expired-callback': () => { botToken = ''; botMsg('The security check expired. Please complete it again.'); },
      'timeout-callback': () => { botToken = ''; botMsg('The security check timed out. Please complete it again.'); },
      'error-callback': () => { botToken = ''; botMsg('The security check could not run. Check your connection and try again.', true); return true; },
    });
  } catch { botMsg('The security check could not load. Check your connection and try again.', true); }
}
const ensureBot = () => { if (widget === undefined && !botLoading) void mountBot(); };
const resetBot = () => { botToken = ''; try { ts().reset(widget); } catch { void mountBot(); } };
$('bot-retry').addEventListener('click', () => { void mountBot(); });
form.addEventListener('focusin', ensureBot, { once: true });

// ---------- photos (re-encoded in the browser, which strips metadata and fits the size limit; uploaded privately; removable) ----------
const picMsg = (m: string) => setError('photos', m || undefined);
const photoBusy = () => photoActivity !== null;
const photoPending = () => photoBusy() || pendingBlob !== null;
function syncPhotoControls() {
  const locked = busy || photoPending();
  const input = $<HTMLInputElement>('f-ph');
  input.disabled = locked || total() >= MAX_INSPIRATION;
  $('photo-add').setAttribute('aria-disabled', String(input.disabled));
  $('photo-cancel').hidden = !pendingBlob || photoBusy() || busy;
  $('photos').querySelectorAll<HTMLButtonElement>('[data-rm],[data-rm-site]').forEach(b => { b.disabled = locked; });
  if (photoBusy()) $('photos').setAttribute('aria-busy', 'true');
  else $('photos').removeAttribute('aria-busy');
  const count = $('ph-count');
  const message = `${total()} of ${MAX_INSPIRATION} chosen${photoActivity ? ` · ${photoActivity}` : ''}`;
  if (count.textContent !== message) count.textContent = message;
}
async function withPhotoWork(activity: PhotoActivity, task: () => Promise<void>) {
  if (busy || photoBusy()) return;
  photoActivity = activity; syncPhotoControls();
  try { await task(); }
  finally { photoActivity = null; syncPhotoControls(); resumePendingPhoto(); }
}
function resumePendingPhoto() {
  if (!pendingBlob || !botToken || busy || photoBusy()) return;
  const blob = pendingBlob; pendingBlob = null;
  void withPhotoWork('Adding photo…', () => upload(blob));
}
$('photo-cancel').addEventListener('click', () => {
  if (photoBusy() || busy) return;
  pendingBlob = null; picMsg(''); syncPhotoControls(); status.textContent = 'Photo cancelled. You can send without it.'; $('f-ph').focus();
});
const downscale = async (file: File): Promise<Blob> => {
  const bmp = await createImageBitmap(file); // rejects for formats this browser cannot decode (for example HEIC on desktop)
  const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!; try { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); } finally { bmp.close(); }
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', 0.85));
};
function renderPhotos(focusAfter?: 'add') {
  const grid = $('photos'), add = $('photo-add');
  grid.querySelectorAll('.c-ph:not(.c-add)').forEach((n) => n.remove());
  site.forEach((id, i) => {
    const c = creations.find((x) => x.slug === id); if (!c) return;
    const tile = h('div', 'c-ph c-site'), img = h('img'), rm = h('button', 'c-rm');
    img.src = c.poster ? `/media/video/${c.video!.slug}-poster.webp` : `/media/img/${c.slug}-480.webp`; img.alt = `Selected inspiration ${i + 1}: ${c.alt}`; img.width = 200; img.height = 200;
    if (c.focus) img.style.objectPosition = c.focus;
    rm.type = 'button'; rm.dataset.rmSite = id; rm.setAttribute('aria-label', `Remove selected inspiration ${i + 1}`); rm.innerHTML = icons.close; tile.append(img, rm); grid.insertBefore(tile, add);
  });
  photos.forEach((p, i) => {
    const tile = h('div', 'c-ph'), rm = h('button', 'c-rm');
    const img = p.url ? h('img') : h('span', 'c-sr-note', 'Your photo'); // a photo whose preview could not be kept is still attached
    if (img instanceof HTMLImageElement) { img.src = p.url; img.alt = `Inspiration photo ${i + 1}`; img.width = 200; img.height = 200; }
    rm.type = 'button'; rm.dataset.rm = p.id; rm.setAttribute('aria-label', `Remove photo ${i + 1}`); rm.innerHTML = icons.close; tile.append(img, rm); grid.insertBefore(tile, add);
  });
  add.hidden = total() >= MAX_INSPIRATION; s.photos = total(); syncPhotoControls(); persist();
  if (focusAfter === 'add') (add.hidden ? q<HTMLElement>('[data-rm],[data-rm-site]') : $('f-ph')).focus();
}
async function upload(blob: Blob) {
  if (!uploadSession && !botToken) { pendingBlob = blob; ensureBot(); picMsg('Please complete the security check below and your photo will be added.'); $('bot4').scrollIntoView({ block: 'center' }); return; }
  picMsg(''); const hadSession = uploadSession;
  try {
    const res = await fetch('/api/uploads', { method: 'POST', headers: { 'X-Submission-Id': submissionId, 'Content-Type': 'image/jpeg', ...(uploadSession ? {} : { 'X-Bot-Token': botToken }) }, body: blob });
    if (!hadSession && res.status !== 429) botToken = '';
    if (res.status !== 201 && res.status !== 429 && !hadSession) resetBot();
    if (res.status === 201) { if (!uploadSession) sessionAt = Date.now(); uploadSession = true; resetBot(); const { attachmentId } = await res.json() as { attachmentId: string }; photos.push({ id: attachmentId, url: URL.createObjectURL(blob) }); void putThumb(attachmentId, blob); renderPhotos(); picMsg(''); }
    else if (res.status === 403) { uploadSession = false; if (hadSession) { pendingBlob = blob; resetBot(); picMsg('The photo session expired. Please complete the security check again, or cancel this photo.'); } else picMsg('The security check did not pass. Please complete it again and add the photo again.'); }
    else if (res.status === 422) picMsg('That photo could not be used. Please try a different JPEG, PNG or WebP image, or remove a photo if you already added three.');
    else if (res.status === 429) picMsg('Too many uploads just now. Please wait a minute and try again.');
    else if (res.status === 409) picMsg('This enquiry was already sent. Please reload the page to start a new one.');
    else picMsg('The photo did not upload. Please try again.');
  } catch { picMsg('The connection dropped. Please try adding the photo again.'); }
}
$<HTMLInputElement>('f-ph').addEventListener('change', async (e) => {
  const input = e.currentTarget as HTMLInputElement, file = input.files?.[0]; input.value = ''; if (!file) return; picMsg('');
  if (busy || photoPending()) return;
  if (total() >= MAX_INSPIRATION) return picMsg('You can choose up to three inspiration photos in total. Remove one to add another.');
  await withPhotoWork('Adding photo…', async () => {
    let blob: Blob; try { blob = await downscale(file); } catch { return picMsg('This photo format is not supported. Please choose a JPEG, PNG or WebP image (on iPhone, pick the photo from your library).'); }
    await upload(blob);
  });
});
$('photos').addEventListener('click', (e) => {
  const rm = (e.target as Element).closest<HTMLButtonElement>('[data-rm-site]'); if (!rm || busy || photoPending()) return;
  setSaved(getSaved().filter((id) => id !== rm.dataset.rmSite)); site = getSaved(); picMsg(''); renderPhotos('add');
});
// The same list can change in another tab or on another page of this tab: re-read it, never exceeding the combined limit.
const resync = () => { if (busy) return; site = getSaved().slice(0, Math.max(0, MAX_INSPIRATION - photos.length)); renderPhotos(); };
addEventListener('storage', resync); addEventListener('pageshow', resync);
$('photos').addEventListener('click', async (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('[data-rm]'); if (!btn) return;
  const p = photos.find((x) => x.id === btn.dataset.rm); if (!p || busy || photoPending()) return;
  let removed = false;
  await withPhotoWork('Removing photo…', async () => {
    try { const r = await fetch(`/api/uploads/${p.id}`, { method: 'DELETE', headers: { 'X-Submission-Id': submissionId } }); if (!r.ok) throw new Error(); if (p.url) URL.revokeObjectURL(p.url); void delThumb(p.id); photos.splice(photos.indexOf(p), 1); removed = true; picMsg(''); }
    catch { picMsg('We could not remove that photo. Please try again.'); }
  });
  if (removed) renderPhotos('add');
});

// ---------- sending ----------
function failBox(title: string, text: string) { const box = $('sent-fail'); box.replaceChildren(); const d = h('div', 'c-errbox'), b = h('b', '', title); d.append(b, document.createTextNode(` ${text}`)); box.append(d); box.focus(); box.scrollIntoView({ block: 'center' }); }
async function send() {
  if (busy) return;
  if (photoPending()) { const msg = pendingBlob && !photoBusy() ? 'Complete the security check or cancel the pending photo before sending.' : 'Please wait for your photo to finish processing before sending.'; picMsg(msg); status.textContent = msg; return; }
  $('sent-fail').replaceChildren(); readForm();
  const errors = validate(s, flavours);
  if (Object.keys(errors).length) { showErrors(errors); status.textContent = 'Please check the highlighted details.'; return; }
  if (!botToken) { ensureBot(); botMsg('Please complete the security check before sending.', !widget); $('bot4').scrollIntoView({ block: 'center' }); return; }
  const body = buildPayload(s, submissionId, photos.map((p) => p.id), botToken, site);
  submissionAttempted = true;
  busy = true;
  // Prevent edits to the submitted snapshot while its receipt is still uncertain.
  // The live status and failure message are outside the disabled fieldset.
  $<HTMLFieldSetElement>('wiz-controls').disabled = true;
  form.setAttribute('aria-busy','true');
  syncPhotoControls(); setNextLabel(); $('btn-next').setAttribute('aria-disabled', 'true'); status.textContent = 'Sending…';
  try {
    const res = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      const reference = (res.status === 200 || res.status === 201) ? receiptReference(await res.json().catch(() => null)) : null;
      if (!reference) {
        resetBot();
        failBox('We could not confirm that your enquiry was received.', 'Your details are still here. Please try again; the same enquiry reference will be recovered if it was saved.');
        return;
      }
      delivered = true; sidStore.del(); clearDraft(photos.map((p) => p.id)); photos.forEach((p) => p.url && URL.revokeObjectURL(p.url));
      location.assign(`/enquiry-received/?ref=${encodeURIComponent(reference)}`); return;
    }
    resetBot(); // the token may be spent; a replayed submission never needs it
    const err = res.status === 400 ? await res.json().catch(() => ({})) as { error?: string } : {};
    if (err.error === 'verification_failed') failBox('We could not send your enquiry.', 'The security check did not pass. Please complete it again and press Send enquiry.');
    else if (res.status === 400) failBox('We could not send your enquiry.', 'Some details were not accepted. Please review your details and try again in a moment.');
    else if (res.status === 409) {
      submissionId = crypto.randomUUID(); sidStore.set(submissionId); uploadSession = false; sessionAt = null; void clearThumbs(photos.map((p) => p.id)); photos.splice(0).forEach((p) => p.url && URL.revokeObjectURL(p.url)); renderPhotos();
      failBox('We could not send your enquiry.', 'This form changed after an earlier attempt, so please add any photos again and press Send enquiry once more.');
    } else if (res.status === 429) failBox('We could not send your enquiry.', 'Too many attempts just now. Please wait a minute and try again. Your details are still here.');
    else failBox('We could not confirm that your enquiry was received.', 'Your details are still here. Please review your details and try again in a moment; sending twice is safe.');
  } catch {
    resetBot();
    failBox('We could not confirm that your enquiry arrived.', 'The connection dropped. Your details are still here. Please try again in a moment; sending twice is safe.');
  } finally {
    busy = false;
    $<HTMLFieldSetElement>('wiz-controls').disabled = false;
    form.removeAttribute('aria-busy');
    syncPhotoControls(); $('btn-next').removeAttribute('aria-disabled'); setNextLabel(); status.textContent = '';
  }
}

// ---------- events ----------
form.addEventListener('submit', (e) => { e.preventDefault(); void send(); });
form.addEventListener('click', (e) => {
  const kind = (e.target as Element).closest<HTMLElement>('[data-kind]');
  if (kind) { s.kind = kind.dataset.kind as ContactKind; syncKind(); clear('contact'); }
});
form.addEventListener('input', (e) => { const k = Object.entries(fieldOf).find(([, id]) => id === (e.target as HTMLElement).id)?.[0]; if (k) clear(k); });
form.addEventListener('change', (e) => { const id = (e.target as HTMLElement).id; if (id === 'f-flavour' || id === 'f-ack') clear(id === 'f-ack' ? 'ack' : 'flavour'); });
$<HTMLInputElement>('f-date').min = todayChicago();

// R2: while a text field has focus the software keyboard leaves little room, so the action bar drops to the bottom.
const typing = (e: Event) => (e.target as HTMLElement).matches?.('input:not([type=checkbox]):not([type=file]),textarea');
form.addEventListener('focusin', (e) => { if (typing(e)) document.documentElement.classList.add('c-kb'); });
form.addEventListener('focusout', (e) => { if (typing(e)) setTimeout(() => { if (!form.contains(document.activeElement) || !(document.activeElement as HTMLElement).matches('input:not([type=checkbox]):not([type=file]),textarea')) document.documentElement.classList.remove('c-kb'); }, 80); });

const idOf: Record<(typeof FIELDS)[number], string> = { date: 'f-date', size: 'f-size', serv: 'f-serv', servings: 'f-servings', flavour: 'f-flavour', theme: 'f-theme', notes: 'f-notes', name: 'f-name', contact: 'f-contact' };
const showOther = () => { $('serv-other').hidden = $<HTMLSelectElement>('f-serv').value !== 'other'; };
/** Writes the answers and photo ids to the tab draft. Raw values (not the sanitised ones) so deliberate edits and cleared values come back exactly. */
function persist() {
  if (restoring || delivered) return;
  const f = Object.fromEntries(FIELDS.map((k) => [k, (document.getElementById(idOf[k]) as HTMLInputElement).value])) as Record<(typeof FIELDS)[number], string>;
  saveDraft({ sid: submissionId, sessionAt: photos.length ? sessionAt : null, kind: s.kind, ack: $<HTMLInputElement>('f-ack').checked, f, photos: photos.map((p) => p.id) });
}
let restoring = true, delivered = false; // delivered: the enquiry was received, so the pagehide save must not bring the draft back
if (draft) {
  for (const k of FIELDS) (document.getElementById(idOf[k]) as HTMLInputElement).value = draft.f[k];
  s.kind = draft.kind as ContactKind; $<HTMLInputElement>('f-ack').checked = draft.ack;
  for (const id of draft.photos) { const p = { id, url: '' }; photos.push(p); void getThumb(id).then((b) => { if (b && photos.includes(p)) { p.url = URL.createObjectURL(b); renderPhotos(); } }); }
  site = getSaved().slice(0, Math.max(0, MAX_INSPIRATION - photos.length)); // chosen gallery photos are merged in, never replaced
}
{ const g = new URLSearchParams(location.search).get('servings'); if (g && /^\d{1,5}$/.test(g) && +g >= 1 && +g <= 10000) { // size-guide hand-off: validated value only
  const f = $<HTMLSelectElement>('f-serv'); if (servingChoices.includes(+g)) f.value = g; else { f.value = 'other'; $<HTMLInputElement>('f-servings').value = g; } } }
showOther();
$('f-serv').addEventListener('change', () => { showOther(); clear('serv', 'servings'); });
syncKind(); restoring = false; renderPhotos();
form.addEventListener('input', persist); form.addEventListener('change', persist); form.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-kind]')) persist(); });
addEventListener('pagehide', persist);
let armed = false;
$('btn-reset').addEventListener('click', () => { // two taps: no browser dialog, and a stray tap cannot wipe the form
  if (busy || photoPending()) return;
  const b = $('btn-reset');
  if (!armed) { armed = true; b.textContent = 'Tap again to clear everything'; return; }
  armed = false; b.textContent = 'Clear my answers and photos'; restoring = true;
  const resetIds = photos.map((p) => p.id);
  for (const id of resetIds) void fetch(`/api/uploads/${id}`, { method: 'DELETE', headers: { 'X-Submission-Id': submissionId } }).catch(() => undefined);
  photos.splice(0).forEach((p) => p.url && URL.revokeObjectURL(p.url)); uploadSession = false; sessionAt = null;
  form.reset(); Object.assign(s, blankState()); syncKind(); showOther(); showErrors({}); $('sent-fail').replaceChildren();
  submissionId = crypto.randomUUID(); sidStore.set(submissionId); clearDraft(resetIds); restoring = false; renderPhotos(); status.textContent = 'Your answers and photos were cleared.';
});

/** Refresh availability without blocking intake or changing a previously attempted payload. The menu still uses its approved static snapshot. */
async function refreshFlavours() {
  try {
    const response = await fetch('/api/catalogue', { credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const next = publishedFlavourNames(await response.json());
    if (!next || submissionAttempted) return;
    const select = $<HTMLSelectElement>('f-flavour');
    const apply = () => {
      if (submissionAttempted) return;
      const selected = select.value;
      const retained = selected && selected !== NOT_SURE && !next.includes(selected);
      // A selection already made is a request for a quote, not a guarantee of availability.
      // Preserve it explicitly instead of silently clearing customer input.
      flavours = retained ? [...next, selected] : next;
      const placeholder = new Option('Choose a flavour', '', false, !selected);
      placeholder.disabled = true;
      const group = (label: string, names: string[], suffix = '') => { const g = document.createElement('optgroup'); g.label = label; g.append(...names.map(name => new Option(name + suffix, name))); return g; };
      const specialty = next.filter(isSpecialtyFlavour), surcharge = `+$${SPECIALTY_FLAVOUR_CENTS / 100}`;
      const groups = [group('Regular Flavours', next.filter(n => !isSpecialtyFlavour(n)))];
      if (specialty.length) groups.push(group(`Specialty Flavours — Additional ${surcharge.slice(1)}`, specialty, ` (${surcharge})`));
      const extra = retained ? [new Option(selected + ' — ask about availability', selected)] : [];
      select.replaceChildren(placeholder, ...groups, ...extra, new Option(NOT_SURE, NOT_SURE));
      select.value = selected;
      if (retained) status.textContent = 'Flavour availability has changed. Your selection is retained as a request to confirm availability.';
      else if (selected) clear('flavour');
    };
    // Do not replace a native select's options while the customer is interacting with it.
    if (document.activeElement === select) select.addEventListener('blur', apply, { once: true });
    else apply();
  } catch { /* Offline, unavailable, or invalid: the approved static choices remain usable. */ }
}
// Enable input only after validation, security, upload and submit handlers are attached.
$<HTMLFieldSetElement>('wiz-controls').disabled = false;
$('form-unavailable').hidden = true;
void refreshFlavours();
