// Enquiry wizard behaviour over the EXISTING Worker contract (docs/CAKEOPEDIA-FINAL-IMPLEMENTATION-DIRECTIVE.md, "Actual enquiry sequence"):
//   Turnstile token -> (first photo) POST /api/uploads opens an hour-long upload session for X-Submission-Id -> more photos / DELETE
//   -> POST /api/enquiries {submissionId, ..., attachmentIds, botToken}: validated, replay-checked, D1 + outbox, then 201/200 {reference}.
// The same submissionId is reused for every retry, so a lost response is replay-safe. Confirmation appears only after that success.
import { DRAFT_KEY, designById, imageOf } from '../data/atelier.ts';
import { icons } from './icons.ts';
import { getSaved, store } from './shell.ts';
import { buildPayload, canEnter, firstInvalidStep, restoreDraft, serializeDraft, todayChicago, validateStep, type ContactKind, type Errors, type WizardState } from './wizard-logic.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const root = $('wiz'), form = $<HTMLFormElement>('wiz-form'), status = $('wiz-status');
const titles = JSON.parse(root.dataset.creations ?? '{}') as Record<string, string>;
const STEPS = ['Style', 'Occasion', 'Inspiration', 'Review'];
const SID = 'cakeopedia-enquiry-sid';
const sidStore = { get: () => { try { return sessionStorage.getItem(SID); } catch { return null; } }, set: (v: string) => { try { sessionStorage.setItem(SID, v); } catch { /* memory copy below */ } }, del: () => { try { sessionStorage.removeItem(SID); } catch { /* ignore */ } } };
let submissionId = sidStore.get() ?? crypto.randomUUID(); sidStore.set(submissionId);

// ---------- state ----------
let s: WizardState = restoreDraft(store.get(DRAFT_KEY));
const qp = new URLSearchParams(location.search);
const slug = qp.get('creation') && titles[qp.get('creation')!] ? qp.get('creation')! : null; // only a known creation may be referenced
if (slug) s.creation = slug;
{ const g = qp.get('servings'), z = qp.get('size'); // size-guide hand-off: validated values only
  if (g && /^\d{1,5}$/.test(g) && +g >= 1 && +g <= 10000) { s.guests = +g; s.notsure = false; }
  if (z && z.length <= 100 && !/[\u0000-\u001f]/.test(z)) s.size = z; }
const photos: { id: string; url: string }[] = [];
let busy = false, botToken = '', widget: string | undefined, botLoading: Promise<void> | undefined, botKey: 'bot' | 'photos' = 'bot';
let uploadSession = false, pendingBlob: Blob | null = null;
const persist = () => store.set(DRAFT_KEY, serializeDraft(s));
const sections = [...form.querySelectorAll<HTMLElement>('[data-step]')];
const q = <T extends HTMLElement>(sel: string, scope: ParentNode = form) => scope.querySelector<T>(sel)!;

// ---------- small DOM helpers (textContent only) ----------
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function errNode(msg: string, key: string) { const p = h('p', 'c-err'); p.id = `err-${key}`; p.setAttribute('role', 'alert'); const i = h('span'); i.innerHTML = icons.warn; const t = h('span', '', msg); p.append(i, t); return p; }
const fieldOf: Record<string, string> = { date: 'f-date', notes: 'f-notes', size: 'f-size', flavour: 'f-flavour', addons: 'f-addons', budget: 'f-budget', name: 'f-name', contact: 'f-contact', ack: 'f-ack' };
function setError(key: string, msg: string | undefined) {
  const slot = form.querySelector<HTMLElement>(`[data-err="${key}"]`); if (!slot) return;
  slot.replaceChildren(); const input = fieldOf[key] ? $(fieldOf[key]!) : null;
  if (!msg) { input?.removeAttribute('aria-invalid'); input?.removeAttribute('aria-describedby'); return; }
  slot.append(errNode(msg, key));
  if (input) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', `err-${key}`); }
}
const clear = (...keys: string[]) => keys.forEach((k) => setError(k, undefined));
/** Shows every error of one step and focuses the first invalid control (inputs by id, chip groups via their error slot). */
function showErrors(e: Errors, scope: HTMLElement) {
  const keys = [...scope.querySelectorAll<HTMLElement>('[data-err]')].map((n) => n.dataset.err!);
  let first: HTMLElement | null = null;
  for (const k of keys) { const msg = (e as Record<string, string | undefined>)[k]; setError(k, msg); if (msg && !first) first = fieldOf[k] ? $(fieldOf[k]!) : form.querySelector<HTMLElement>(`[data-err="${k}"]`); }
  if (first) { if (first.closest('details')) (first.closest('details') as HTMLDetailsElement).open = true; first.focus(); first.scrollIntoView({ block: 'center', behavior: 'auto' }); }
}

// ---------- summary ----------
const fmtDate = (v: string) => { const [y, m, d] = v.split('-').map(Number); return new Date(y!, m! - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); };
function summary(): HTMLElement {
  const card = h('div', 'c-sumcard'); card.append(h('h2', '', 'Your enquiry'));
  const picked = s.sel.map((id) => designById(id)!).filter(Boolean);
  if (picked.length) { const th = h('div', 'c-thumbs'); for (const d of picked.slice(0, 4)) { const i = h('img'); i.src = imageOf(d, 480); i.alt = d.name; i.width = 56; i.height = 70; i.style.objectPosition = d.pos; th.append(i); } if (picked.length > 4) th.append(h('span', 'c-badge', `+${picked.length - 4}`)); card.append(th); }
  const names = picked.map((d) => d.name); if (s.creation) names.push(titles[s.creation]!); if (s.other) names.push('another idea');
  const rows: [string, string, number][] = [
    ['Style', names.length ? names.join(', ') : 'Not chosen', 1], ['Occasion', s.occasion || 'Not chosen', 2],
    ['Date', s.undecided ? 'Not decided yet' : s.date ? fmtDate(s.date) : 'Not set', 2], ['Guests', s.notsure || !s.guests ? 'Not decided yet' : String(s.guests), 2],
    ['Photos', photos.length ? `${photos.length} added` : 'None added', 3],
  ];
  for (const [k, v, n] of rows) { const r = h('div', 'c-srow'), right = h('span'), b = h('b', '', v), e = h('button', '', 'Edit'); e.type = 'button'; e.dataset.goto = String(n); e.setAttribute('aria-label', `Edit ${k.toLowerCase()}`); right.append(b, e); r.append(h('span', '', k), right); card.append(r); }
  card.append(h('p', 'c-sumnote', 'An enquiry is not a booking. We reply with availability and a quote.'));
  return card;
}
const renderSummary = () => { $('sum-side').replaceChildren(summary()); $('sum-mobile').replaceChildren(summary()); };

// ---------- view <-> state ----------
function syncAll() {
  form.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', String(s.sel.includes(b.dataset.pick!))));
  const saved = getSaved(); form.querySelectorAll<HTMLElement>('[data-saved-mark]').forEach((m) => { m.hidden = !saved.includes(m.dataset.savedMark!); });
  q('[data-other]').setAttribute('aria-pressed', String(s.other));
  const chip = $<HTMLButtonElement>('creation-chip'); chip.hidden = !slug; if (slug) { chip.textContent = titles[slug]!; chip.setAttribute('aria-pressed', String(s.creation === slug)); }
  form.querySelectorAll<HTMLElement>('[data-occ]').forEach((b) => b.setAttribute('aria-pressed', String(s.occasion === b.dataset.occ)));
  const date = $<HTMLInputElement>('f-date'); date.min = todayChicago(); date.value = s.date; date.disabled = s.undecided; $<HTMLInputElement>('f-und').checked = s.undecided;
  syncGuests(); $<HTMLTextAreaElement>('f-notes').value = s.notes;
  form.querySelectorAll<HTMLElement>('[data-ful]').forEach((b) => b.setAttribute('aria-pressed', String(s.fulfilment === b.dataset.ful)));
  $<HTMLInputElement>('f-size').value = s.size; $<HTMLInputElement>('f-flavour').value = s.flavour; $<HTMLInputElement>('f-addons').value = s.addons; $<HTMLInputElement>('f-budget').value = s.budget;
  if (s.size || s.flavour || s.addons || s.budget || s.fulfilment !== 'not-sure') $<HTMLDetailsElement>('more-details').open = true;
  $<HTMLInputElement>('f-name').value = s.name; $<HTMLInputElement>('f-contact').value = s.contact; $<HTMLInputElement>('f-ack').checked = s.ack; syncKind();
}
function syncGuests() { $('gv').textContent = s.notsure ? '—' : String(s.guests); $<HTMLInputElement>('f-ns').checked = s.notsure; q('[data-g="-1"]').setAttribute('aria-disabled', String(s.notsure || s.guests <= 1)); }
const kindCfg = { email: ['Email address', 'email', 'email', 'email'], phone: ['Phone or text number', 'tel', 'tel', 'tel'], instagram: ['Instagram handle', 'text', 'off', 'text'] } as const;
function syncKind() {
  const [label, type, ac, mode] = kindCfg[s.kind]; $('contact-l').textContent = label; const c = $<HTMLInputElement>('f-contact'); c.type = type; c.autocomplete = ac; c.inputMode = mode;
  form.querySelectorAll<HTMLElement>('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', String(s.kind === b.dataset.kind)));
}
function showStep(n: 1 | 2 | 3 | 4, focus: boolean) {
  s.step = n;
  sections.forEach((sec) => { const on = sec.dataset.step === String(n); sec.hidden = !on; if (on && focus) { sec.classList.remove('c-step-s'); void sec.offsetWidth; sec.classList.add('c-step-s'); } });
  $('stepno').textContent = `Step ${n} of 4 · ${STEPS[n - 1]}`;
  root.querySelectorAll('.c-bar').forEach((b, i) => b.classList.toggle('c-on', i < n));
  $('btn-back').hidden = n === 1;
  setNextLabel(); renderSummary(); persist();
  if (n === 4) void mountBot($('bot4-w'), 'bot');
  if (focus) { scrollTo(0, 0); q<HTMLElement>(`#h-${n}`).focus({ preventScroll: true }); }
}
function setNextLabel() { const n = $('btn-next'); n.replaceChildren(); if (busy) { n.append(h('span', 'c-spin'), document.createTextNode('Sending…')); } else n.textContent = s.step === 4 ? 'Send enquiry' : s.step === 3 && !photos.length ? 'Skip this step' : 'Continue'; }

/** F1: forward moves are validated one step at a time; Edit/summary jumps to a later step are refused until every step before it is valid. */
function go(n: 1 | 2 | 3 | 4) {
  if (n > s.step && !canEnter(s, n)) { const bad = firstInvalidStep(s) ?? s.step; if (bad < n) { if (bad !== s.step) showStep(bad, true); showErrors(validateStep(s, bad), q(`[data-step="${bad}"]`)); status.textContent = 'Please finish this step first.'; return; } }
  clear('bot'); showStep(n, true);
}
function next() { const e = validateStep(s, s.step); if (Object.keys(e).length) { showErrors(e, q(`[data-step="${s.step}"]`)); return; } go((s.step + 1) as 3 | 4); }

// ---------- Turnstile (explicit render; single-use tokens, reset after every attempt that is not a success) ----------
type TS = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void };
const ts = () => (window as unknown as { turnstile: TS }).turnstile;
const botMsg = (m: string, retry = false) => { setError(botKey, m || undefined); $('bot-retry').hidden = !retry || botKey !== 'bot'; };
const loadTurnstile = () => (botLoading ??= new Promise<void>((ok, no) => {
  const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true;
  sc.onload = () => ok(); sc.onerror = () => { sc.remove(); botLoading = undefined; no(new Error('load')); }; document.head.append(sc);
}));
async function mountBot(slot: HTMLElement, key: 'bot' | 'photos') {
  botToken = ''; botKey = key; botMsg('');
  try {
    await loadTurnstile();
    if (widget !== undefined) { try { ts().remove(widget); } catch { /* already gone */ } widget = undefined; }
    widget = ts().render(slot, {
      sitekey: root.dataset.sitekey, action: 'enquiry', size: 'flexible', theme: 'light', 'response-field': false,
      callback: (t: string) => { botToken = t; botMsg(''); if (pendingBlob) { const b = pendingBlob; pendingBlob = null; void upload(b); } },
      'expired-callback': () => { botToken = ''; botMsg('The security check expired. Please complete it again.'); },
      'timeout-callback': () => { botToken = ''; botMsg('The security check timed out. Please complete it again.'); },
      'error-callback': () => { botToken = ''; botMsg('The security check could not run. Check your connection and try again.', true); return true; },
    });
  } catch { botMsg('The security check could not load. Check your connection and try again.', true); }
}
const resetBot = () => { botToken = ''; try { ts().reset(widget); } catch { void mountBot($(botKey === 'bot' ? 'bot4-w' : 'bot3-w'), botKey); } };
$('bot-retry').addEventListener('click', () => { void mountBot($('bot4-w'), 'bot'); });

// ---------- photos (re-encoded in the browser, which strips metadata and fits the size limit; uploaded privately; removable) ----------
const picMsg = (m: string) => setError('photos', m || undefined);
const downscale = async (file: File): Promise<Blob> => {
  const bmp = await createImageBitmap(file); // rejects for formats this browser cannot decode (for example HEIC on desktop)
  const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', 0.85));
};
function renderPhotos(focusAfter?: 'add') {
  const grid = $('photos'), add = $('photo-add');
  grid.querySelectorAll('.c-ph:not(.c-add)').forEach((n) => n.remove());
  photos.forEach((p, i) => {
    const tile = h('div', 'c-ph'), img = h('img'), rm = h('button', 'c-rm'); img.src = p.url; img.alt = `Inspiration photo ${i + 1}`; img.width = 200; img.height = 200;
    rm.type = 'button'; rm.dataset.rm = p.id; rm.setAttribute('aria-label', `Remove photo ${i + 1}`); rm.innerHTML = icons.close; tile.append(img, rm); grid.insertBefore(tile, add);
  });
  add.hidden = photos.length >= 3; $('ph-count').textContent = `${photos.length} of 3 added`; s.photos = photos.length; setNextLabel(); renderSummary();
  if (focusAfter === 'add') (add.hidden ? q<HTMLElement>('[data-rm]') : $('f-ph')).focus();
}
async function upload(blob: Blob) {
  if (!uploadSession && !botToken) { pendingBlob = blob; $('bot3').hidden = false; await mountBot($('bot3-w'), 'photos'); picMsg('Please complete the security check and your photo will be added.'); return; }
  $('photos').setAttribute('aria-busy', 'true'); picMsg('');
  try {
    const res = await fetch('/api/uploads', { method: 'POST', headers: { 'X-Submission-Id': submissionId, 'Content-Type': 'image/jpeg', ...(uploadSession ? {} : { 'X-Bot-Token': botToken }) }, body: blob });
    if (!uploadSession && res.status !== 429) { botToken = ''; if (res.status !== 201) resetBot(); }
    if (res.status === 201) { uploadSession = true; $('bot3').hidden = true; const { attachmentId } = await res.json() as { attachmentId: string }; photos.push({ id: attachmentId, url: URL.createObjectURL(blob) }); renderPhotos(); picMsg(''); }
    else if (res.status === 403) { uploadSession = false; $('bot3').hidden = false; pendingBlob = blob; picMsg('The security check did not pass. Please complete it again and your photo will be added.'); }
    else if (res.status === 422) picMsg('That photo could not be used. Please try a different JPEG, PNG or WebP image, or remove a photo if you already added three.');
    else if (res.status === 429) picMsg('Too many uploads just now. Please wait a minute and try again.');
    else if (res.status === 409) picMsg('This enquiry was already sent. Please reload the page to start a new one.');
    else picMsg('The photo did not upload. Please try again.');
  } catch { picMsg('The connection dropped. Please try adding the photo again.'); }
  finally { $('photos').removeAttribute('aria-busy'); }
}
$<HTMLInputElement>('f-ph').addEventListener('change', async (e) => {
  const input = e.currentTarget as HTMLInputElement, file = input.files?.[0]; input.value = ''; if (!file) return; picMsg('');
  if (photos.length >= 3) return picMsg('You can add up to three photos.');
  let blob: Blob; try { blob = await downscale(file); } catch { return picMsg('This photo format is not supported. Please choose a JPEG, PNG or WebP image (on iPhone, pick the photo from your library).'); }
  await upload(blob);
});
$('photos').addEventListener('click', async (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('[data-rm]'); if (!btn) return;
  const p = photos.find((x) => x.id === btn.dataset.rm); if (!p) return; btn.setAttribute('aria-disabled', 'true');
  try { const r = await fetch(`/api/uploads/${p.id}`, { method: 'DELETE', headers: { 'X-Submission-Id': submissionId } }); if (!r.ok) throw new Error(); URL.revokeObjectURL(p.url); photos.splice(photos.indexOf(p), 1); renderPhotos('add'); picMsg(''); }
  catch { btn.removeAttribute('aria-disabled'); picMsg('We could not remove that photo. Please try again.'); }
});

// ---------- sending ----------
function failBox(title: string, text: string) { const box = $('sent-fail'); box.replaceChildren(); const d = h('div', 'c-errbox'), b = h('b', '', title); d.append(b, document.createTextNode(` ${text}`)); box.append(d); box.focus(); box.scrollIntoView({ block: 'center' }); }
async function send() {
  if (busy) return;
  $('sent-fail').replaceChildren();
  const bad = firstInvalidStep(s);
  if (bad) { if (bad !== s.step) showStep(bad, false); showErrors(validateStep(s, bad), q(`[data-step="${bad}"]`)); status.textContent = `Please check step ${bad}.`; return; }
  if (!botToken) { botKey = 'bot'; botMsg('Please complete the security check before sending.', !widget); $('bot4').scrollIntoView({ block: 'center' }); return; }
  const body = buildPayload(s, submissionId, photos.map((p) => p.id), botToken);
  busy = true; setNextLabel(); $('btn-next').setAttribute('aria-disabled', 'true'); status.textContent = 'Sending…';
  try {
    const res = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) {
      const { reference } = await res.json() as { reference: string };
      store.del(DRAFT_KEY); sidStore.del(); photos.forEach((p) => URL.revokeObjectURL(p.url));
      location.assign(`/enquiry-received/?ref=${encodeURIComponent(reference)}`); return;
    }
    resetBot(); // the token may be spent; a replayed submission never needs it
    const err = res.status === 400 ? await res.json().catch(() => ({})) as { error?: string } : {};
    if (err.error === 'verification_failed') failBox('We could not send your enquiry.', 'The security check did not pass. Please complete it again and press Send enquiry.');
    else if (res.status === 400) failBox('We could not send your enquiry.', 'Some details were not accepted. Please review your details and try again in a moment.');
    else if (res.status === 409) {
      submissionId = crypto.randomUUID(); sidStore.set(submissionId); uploadSession = false; photos.splice(0).forEach((p) => URL.revokeObjectURL(p.url)); renderPhotos();
      failBox('We could not send your enquiry.', 'This form changed after an earlier attempt, so please add any photos again and press Send enquiry once more.');
    } else if (res.status === 429) failBox('We could not send your enquiry.', 'Too many attempts just now. Please wait a minute and try again. Your details are still here.');
    else failBox('We could not confirm that your enquiry was received.', 'Your details are still here. Please review your details and try again in a moment; sending twice is safe.');
  } catch {
    resetBot();
    failBox('We could not confirm that your enquiry arrived.', 'The connection dropped. Your details are still here. Please try again in a moment; sending twice is safe.');
  } finally { busy = false; $('btn-next').removeAttribute('aria-disabled'); setNextLabel(); status.textContent = ''; }
}

// ---------- events ----------
form.addEventListener('submit', (e) => { e.preventDefault(); if (busy) return; if (s.step === 4) void send(); else next(); });
$('btn-back').addEventListener('click', () => { if (!busy && s.step > 1) go((s.step - 1) as 1 | 2 | 3); });
root.addEventListener('click', (e) => {
  const t = e.target as Element;
  const pick = t.closest<HTMLElement>('[data-pick]');
  if (pick) { const id = pick.dataset.pick!; s.sel = s.sel.includes(id) ? s.sel.filter((x) => x !== id) : [...s.sel, id]; pick.setAttribute('aria-pressed', String(s.sel.includes(id))); clear('style'); persist(); renderSummary(); return; }
  if (t.closest('[data-other]')) { s.other = !s.other; q('[data-other]').setAttribute('aria-pressed', String(s.other)); clear('style'); persist(); renderSummary(); return; }
  if (t.closest('#creation-chip')) { s.creation = s.creation ? null : slug; $('creation-chip').setAttribute('aria-pressed', String(!!s.creation)); clear('style'); renderSummary(); return; }
  const occ = t.closest<HTMLElement>('[data-occ]');
  if (occ) { s.occasion = occ.dataset.occ!; form.querySelectorAll<HTMLElement>('[data-occ]').forEach((b) => b.setAttribute('aria-pressed', String(b === occ))); clear('occ'); persist(); renderSummary(); return; }
  const g = t.closest<HTMLElement>('[data-g]');
  if (g) { const d = Number(g.dataset.g); if (g.getAttribute('aria-disabled') === 'true') return; if (s.notsure) { if (d < 0) return; s.notsure = false; s.guests = 0; } s.guests = Math.max(1, Math.min(10000, s.guests + d)); syncGuests(); clear('guests'); persist(); renderSummary(); status.textContent = `${s.guests} guests`; return; }
  const ful = t.closest<HTMLElement>('[data-ful]');
  if (ful) { s.fulfilment = ful.dataset.ful as WizardState['fulfilment']; form.querySelectorAll<HTMLElement>('[data-ful]').forEach((b) => b.setAttribute('aria-pressed', String(b === ful))); return; }
  const kind = t.closest<HTMLElement>('[data-kind]');
  if (kind) { s.kind = kind.dataset.kind as ContactKind; syncKind(); clear('contact'); return; }
  const gt = t.closest<HTMLElement>('[data-goto]');
  if (gt && !busy) go(Number(gt.dataset.goto) as 1 | 2 | 3 | 4);
});
form.addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement; const set = (k: keyof WizardState, v: string, err?: string) => { (s as unknown as Record<string, unknown>)[k] = v; if (err) clear(err); };
  switch (t.id) {
    case 'f-date': set('date', t.value, 'date'); persist(); renderSummary(); break;
    case 'f-notes': set('notes', t.value, 'notes'); break;
    case 'f-size': set('size', t.value, 'size'); break; case 'f-flavour': set('flavour', t.value, 'flavour'); break;
    case 'f-addons': set('addons', t.value, 'addons'); break; case 'f-budget': set('budget', t.value, 'budget'); break;
    case 'f-name': set('name', t.value, 'name'); break; case 'f-contact': set('contact', t.value, 'contact'); break;
  }
});
form.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'f-und') { s.undecided = t.checked; const d = $<HTMLInputElement>('f-date'); d.disabled = t.checked; if (t.checked) { s.date = ''; d.value = ''; } clear('date'); persist(); renderSummary(); }
  if (t.id === 'f-ns') { s.notsure = t.checked; if (!t.checked && !s.guests) s.guests = 1; if (t.checked) s.guests = 0; syncGuests(); clear('guests'); persist(); renderSummary(); }
  if (t.id === 'f-ack') { s.ack = t.checked; clear('ack'); }
});

// R2: while a text field has focus the software keyboard leaves little room, so the tab bar steps aside and the action bar drops to the bottom.
const typing = (e: Event) => (e.target as HTMLElement).matches?.('input:not([type=checkbox]):not([type=file]),textarea');
form.addEventListener('focusin', (e) => { if (typing(e)) document.documentElement.classList.add('c-kb'); });
form.addEventListener('focusout', (e) => { if (typing(e)) setTimeout(() => { if (!form.contains(document.activeElement) || !(document.activeElement as HTMLElement).matches('input:not([type=checkbox]):not([type=file]),textarea')) document.documentElement.classList.remove('c-kb'); }, 80); });

// F3: nothing above is re-rendered under the user; the only rebuilt nodes are the read-only summaries and the photo tiles, and focus is moved on purpose.
syncAll(); showStep(s.step, false); renderPhotos();
addEventListener('pageshow', () => { const saved = getSaved(); form.querySelectorAll<HTMLElement>('[data-saved-mark]').forEach((m) => { m.hidden = !saved.includes(m.dataset.savedMark!); }); });
