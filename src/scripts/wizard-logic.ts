// Pure enquiry-form rules (owner, 29 Nov 2026: one simple form, no cake picker). No DOM here so it is unit-tested.
// The payload is the Worker's contract (worker/contract.ts); the Worker re-validates everything.
export type ContactKind = 'email' | 'phone' | 'instagram';
export const NOT_SURE = 'Not sure yet';
export interface FormState {
  date: string; servings: string; flavour: string; theme: string; notes: string;
  photos: number; // count only; the attachment ids live with the uploader
  name: string; kind: ContactKind; contact: string; ack: boolean;
}
export type Errors = Partial<Record<'date' | 'servings' | 'flavour' | 'theme' | 'notes' | 'photos' | 'name' | 'contact' | 'ack', string>>;

export const blankState = (): FormState => ({ date: '', servings: '', flavour: '', theme: '', notes: '', photos: 0, name: '', kind: 'email', contact: '', ack: false });

/** Today's calendar date in Austin, so "past" means the same thing for the baker and the customer. */
export const todayChicago = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const realDate = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number(v.slice(0, 4)) < 2000) return false;
  const date = new Date(v + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v;
};

const contactError = (kind: ContactKind, raw: string): string | null => {
  const v = raw.trim();
  if (!v) return kind === 'email' ? 'Please add your email address.' : kind === 'phone' ? 'Please add your phone number.' : 'Please add your Instagram handle.';
  if (kind === 'email') return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) && v.length <= 254 ? null : 'That email address does not look right.';
  if (kind === 'phone') return /^\+?\d{10,15}$/.test(v.replace(/[\s().-]/g, '')) ? null : 'Please enter a phone number with area code, for example (512) 555-0100. Try Instagram or email if your number has an unusual format.';
  return /^[A-Za-z0-9._]{1,30}$/.test(v.replace(/^@/, '')) ? null : 'Instagram handles use letters, numbers, dots and underscores.';
};

/** Every error at once, in page order, so the first can be focused and the rest are already explained. `flavours` is the approved list (plus "Not sure yet"). */
export function validate(s: FormState, flavours: readonly string[], today = todayChicago()): Errors {
  const e: Errors = {};
  if (!s.date) e.date = 'Please pick the date you need the cake.';
  else if (!realDate(s.date)) e.date = 'That date does not look right.';
  else if (s.date < today) e.date = 'Please choose a date that has not passed.';
  if (!/^\d+$/.test(s.servings.trim()) || +s.servings < 1 || +s.servings > 10000) e.servings = 'Please enter a whole number of servings, roughly is fine.';
  if (![...flavours, NOT_SURE].includes(s.flavour)) e.flavour = 'Please choose a flavour, or "Not sure yet".';
  if (!s.theme.trim()) e.theme = 'Please tell us the theme, even in a few words.';
  else if (s.theme.trim().length > 300) e.theme = 'Please keep the theme under 300 characters.';
  if (s.notes.trim().length > 2000) e.notes = 'Please shorten your comments a little.';
  if (s.photos < 0 || s.photos > 3) e.photos = 'You can choose up to three inspiration photos in total.';
  if (!s.name.trim() || s.name.trim().length > 100) e.name = 'Please enter your name.';
  const c = contactError(s.kind, s.contact); if (c) e.contact = c;
  if (!s.ack) e.ack = 'Please confirm to continue.';
  return e;
}

export interface Payload {
  submissionId: string; name: string; contact: { kind: ContactKind; value: string };
  eventDate: string; dateUndecided: false; servings: number; flavour: string; theme: string; notes: string | null;
  attachmentIds: string[]; creationIds?: string[]; privacyAck: true; botToken: string;
}
/** `creationIds` are gallery photographs chosen as inspiration (stable ids, never URLs); omitted when none, so older payloads are unchanged. */
export const buildPayload = (s: FormState, submissionId: string, attachmentIds: string[], botToken: string, creationIds: readonly string[] = []): Payload => ({
  submissionId, name: s.name.trim(), contact: { kind: s.kind, value: s.contact.trim() },
  eventDate: s.date, dateUndecided: false, servings: Number(s.servings), flavour: s.flavour, theme: s.theme.trim(), notes: s.notes.trim() || null,
  attachmentIds, ...(creationIds.length ? { creationIds: [...creationIds] } : {}), privacyAck: true, botToken,
});


/** Only the small public flavour projection is needed in the browser. A failed or malformed refresh leaves the approved build list intact. */
export function publishedFlavourNames(value: unknown): string[] | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as { version?: unknown; catalogue?: { flavours?: unknown } };
  if (typeof v.version !== 'number' || !Number.isSafeInteger(v.version) || v.version < 1) return null;
  const rows = v.catalogue?.flavours;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 60) return null;
  const names: string[] = [], seen = new Set([NOT_SURE.toLowerCase()]);
  for (const row of rows) {
    if (!row || typeof row !== 'object' || typeof row.name !== 'string' || typeof row.available !== 'boolean' ||
      !row.name.trim() || row.name.length > 100 || /[\u0000-\u001f\u007f]/u.test(row.name)) return null;
    const name = row.name.trim(), key = name.toLowerCase();
    if (row.available && !seen.has(key)) { seen.add(key); names.push(name); }
  }
  return names.length ? names : null;
}


/** The Worker returns a CK-prefixed UUID; HTTP success alone is not a receipt. */
export function receiptReference(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const ref = (value as {reference?: unknown}).reference;
  return typeof ref === 'string' && /^CK-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref) ? ref : null;
}
