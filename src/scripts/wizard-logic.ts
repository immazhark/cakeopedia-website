// Pure enquiry-wizard rules: validation, draft restore, step gating and the request payload. No DOM here so it is unit-tested.
// The payload shape is the Worker's existing contract (worker/contract.ts); nothing here relaxes it.
import { designById, occasions } from '../data/atelier.ts';

export type ContactKind = 'email' | 'phone' | 'instagram';
export type Fulfilment = 'pickup' | 'delivery' | 'not-sure';
export interface WizardState {
  step: 1 | 2 | 3 | 4;
  sel: string[]; other: boolean; creation: string | null;
  occasion: string; date: string; undecided: boolean; guests: number; notsure: boolean;
  fulfilment: Fulfilment; size: string; flavour: string; addons: string; budget: string; notes: string;
  photos: number; // count only; the attachment ids live with the uploader
  name: string; kind: ContactKind; contact: string; ack: boolean;
}
export type Errors = Partial<Record<'style' | 'occ' | 'date' | 'guests' | 'size' | 'flavour' | 'addons' | 'budget' | 'notes' | 'photos' | 'name' | 'contact' | 'ack', string>>;

export const blankState = (): WizardState => ({
  step: 1, sel: [], other: false, creation: null, occasion: '', date: '', undecided: false, guests: 0, notsure: true,
  fulfilment: 'not-sure', size: '', flavour: '', addons: '', budget: '', notes: '', photos: 0, name: '', kind: 'email', contact: '', ack: false,
});

/** Today's calendar date in Austin, so "past" means the same thing for the baker and the customer. */
export const todayChicago = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const realDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number(v.slice(0, 4)) >= 2000 && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
export const addonList = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);
/** Designs the customer picked travel as the first line of the notes, so no design is lost to the Worker's creation allow-list. */
export function composeNotes(s: Pick<WizardState, 'sel' | 'notes'>): string {
  const names = s.sel.map((id) => designById(id)?.name).filter(Boolean);
  const head = names.length ? `Designs I like: ${names.join(', ')}.` : '';
  return [head, s.notes.trim()].filter(Boolean).join('\n\n');
}

const contactError = (kind: ContactKind, raw: string): string | null => {
  const v = raw.trim();
  if (!v) return kind === 'email' ? 'Please add your email address.' : kind === 'phone' ? 'Please add your phone number.' : 'Please add your Instagram handle.';
  if (kind === 'email') return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) && v.length <= 254 ? null : 'That email address does not look right.';
  if (kind === 'phone') return /^\+?\d{10,15}$/.test(v.replace(/[\s().-]/g, '')) ? null : 'Please enter a phone number with area code, for example (512) 555-0100. Try Instagram or email if your number has an unusual format.';
  return /^[A-Za-z0-9._]{1,30}$/.test(v.replace(/^@/, '')) ? null : 'Instagram handles use letters, numbers, dots and underscores.';
};

export function validateStep(s: WizardState, step: 1 | 2 | 3 | 4, today = todayChicago()): Errors {
  const e: Errors = {};
  if (step === 1 && !s.sel.length && !s.other && !s.creation) e.style = 'Choose at least one design, or tell us you have another idea.';
  if (step === 2) {
    if (!(occasions as readonly string[]).includes(s.occasion)) e.occ = 'Choose an occasion.';
    if (!s.undecided) {
      if (!s.date) e.date = 'Pick a date, or tell us you have not decided yet.';
      else if (!realDate(s.date)) e.date = 'That date does not look right.';
      else if (s.date < today) e.date = 'Please choose a date that has not passed.';
    }
    if (!s.notsure && !(Number.isInteger(s.guests) && s.guests >= 1 && s.guests <= 10000)) e.guests = 'Please enter a whole number of guests.';
    if (s.size.length > 100) e.size = 'Please keep this under 100 characters.';
    if (s.flavour.length > 100) e.flavour = 'Please keep this under 100 characters.';
    const a = addonList(s.addons);
    if (a.length > 8 || a.some((x) => x.length > 60)) e.addons = 'Please list up to eight short add-ons.';
    if (s.budget && !(/^\d+$/.test(s.budget) && Number(s.budget) <= 100000)) e.budget = 'Please enter whole dollars.';
    if (composeNotes(s).length > 2000) e.notes = 'Please shorten your notes a little.';
  }
  if (step === 3 && (s.photos < 0 || s.photos > 3)) e.photos = 'You can add up to three photos.';
  if (step === 4) {
    if (!s.name.trim() || s.name.trim().length > 100) e.name = 'Please enter your name.';
    const c = contactError(s.kind, s.contact); if (c) e.contact = c;
    if (!s.ack) e.ack = 'Please confirm to continue.';
  }
  return e;
}
/** F1/F2: the first required step whose answers are not valid, or null when the whole payload is. Step 3 is optional but still bounds photos. */
export function firstInvalidStep(s: WizardState, today = todayChicago()): 1 | 2 | 3 | 4 | null {
  for (const n of [1, 2, 3, 4] as const) if (Object.keys(validateStep(s, n, today)).length) return n;
  return null;
}
/** F1: a step may be entered only if every step before it is valid. Back is always allowed. */
export const canEnter = (s: WizardState, target: number, today = todayChicago()): boolean => {
  for (let n = 1; n < target; n++) if (Object.keys(validateStep(s, n as 1 | 2 | 3, today)).length) return false;
  return true;
};

const draftFields = ['step', 'sel', 'other', 'occasion', 'date', 'undecided', 'guests', 'notsure'] as const;
/** cka-draft holds only these non-personal choices (never notes, photos, name, contact or consent). */
export const serializeDraft = (s: WizardState) => JSON.stringify(Object.fromEntries(draftFields.map((k) => [k, s[k]])));
/** F2: a restored draft is untrusted. Every field is re-validated, the step is capped at 3 and never lands beyond an invalid earlier step. */
export function restoreDraft(raw: string | null, base: WizardState = blankState(), today = todayChicago()): WizardState {
  const s = { ...base };
  let d: Record<string, unknown>;
  try { const v: unknown = JSON.parse(raw ?? 'null'); if (!v || typeof v !== 'object' || Array.isArray(v)) return s; d = v as Record<string, unknown>; } catch { return s; }
  if (Array.isArray(d.sel)) s.sel = [...new Set(d.sel.filter((x): x is string => typeof x === 'string' && !!designById(x)))];
  if (typeof d.other === 'boolean') s.other = d.other;
  if (typeof d.occasion === 'string' && (occasions as readonly string[]).includes(d.occasion)) s.occasion = d.occasion;
  if (typeof d.undecided === 'boolean') s.undecided = d.undecided;
  if (typeof d.date === 'string' && realDate(d.date) && d.date >= today && !s.undecided) s.date = d.date;
  if (typeof d.notsure === 'boolean') s.notsure = d.notsure;
  if (typeof d.guests === 'number' && Number.isInteger(d.guests) && d.guests >= 1 && d.guests <= 10000) s.guests = d.guests; else if (!s.notsure) s.notsure = true;
  if (s.notsure) s.guests = 0;
  const want = typeof d.step === 'number' && Number.isInteger(d.step) ? Math.min(3, Math.max(1, d.step)) : 1;
  let step = 1;
  while (step < want && canEnter(s, step + 1, today)) step++;
  s.step = step as 1 | 2 | 3;
  return s;
}
/** The "Enquire about this design" hand-off from a detail sheet: keeps what was already chosen, adds the design, lands on step 2. */
export function draftWithDesign(raw: string | null, id: string): string {
  const s = restoreDraft(raw);
  if (designById(id) && !s.sel.includes(id)) s.sel.push(id);
  s.step = 2;
  return serializeDraft(s);
}

export interface Payload {
  submissionId: string; name: string; contact: { kind: ContactKind; value: string };
  eventDate: string | null; dateUndecided: boolean; occasion: string | null; servings: number | null; notes: string | null;
  size: string | null; flavour: string | null; addons: string[]; fulfilment: Fulfilment; budgetCents: number | null;
  creationIds: string[]; attachmentIds: string[]; privacyAck: true; botToken: string;
}
export function buildPayload(s: WizardState, submissionId: string, attachmentIds: string[], botToken: string): Payload {
  const notes = composeNotes(s);
  return {
    submissionId, name: s.name.trim(), contact: { kind: s.kind, value: s.contact.trim() },
    eventDate: s.undecided ? null : s.date, dateUndecided: s.undecided, occasion: s.occasion || null,
    servings: s.notsure ? null : s.guests, notes: notes || null, size: s.size.trim() || null, flavour: s.flavour.trim() || null,
    addons: addonList(s.addons), fulfilment: s.fulfilment, budgetCents: s.budget ? Number(s.budget) * 100 : null,
    creationIds: s.creation ? [s.creation] : [], attachmentIds, privacyAck: true, botToken,
  };
}
