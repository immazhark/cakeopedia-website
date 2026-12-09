import { specialtySurchargeCents, SPECIALTY_FLAVOUR_CENTS } from '../src/data/pricing.ts';
// Pure, provisional message builder. Persist the exact bytes before sending.
// Copy and sender identity require approval before production activation.
type Config = Readonly<{ from: string; owner: string; site?: string }>;
type Contact = Readonly<{ kind: 'email' | 'phone' | 'instagram'; value: string }>;
type Snapshot = { kind: 'send'; payload: string } | { kind: 'skip'; reason: 'non_email_contact' };
export function address(value: string): string {
  if (value.length > 254 || !/^[a-zA-Z0-9.!#$%&'*+\/=\?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(value) || /[\r\n]/.test(value)) throw Error('Invalid notification address');
  return value;
}
export function validateNotificationAddresses(config: Config): void {
  address(config.from);
  address(config.owner);
}
export interface EnquiryDetail { id: string; createdAt: number; payload: Record<string, unknown>; pictures: number }
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : 'Not given');
/** Owner email (29 Nov 2026): the submitted details in the body; pictures stay private behind the dashboard link, never attached. */
function ownerMessage(config: Config, reference: string, contact: Contact, d: EnquiryDetail) {
  const p = d.payload, link = config.site && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(config.site) ? `${config.site}/admin/#enquiry=${d.id}` : null;
  const rows: [string, string][] = [['Customer name', str(p.name)], ['Contact details', `${contact.kind}: ${contact.value}`], ['Requested date', str(p.eventDate)],
    ['Cake size', str(p.size)], ['Serving size', p.servings == null ? 'Not sure — please advise' : String(p.servings)], ['Flavour', str(p.flavour)], ['Theme', str(p.theme)], ['Additional comments / Customisation', str(p.notes)],
    ['Inspiration pictures', d.pictures ? `${d.pictures} (view them in the dashboard)` : 'None']];
  // Specialty flavour (owner, 2 Dec 2026): the charge is derived here from the flavour name, never read from the customer's payload.
  if (specialtySurchargeCents(str(p.flavour)) > 0) rows.splice(6, 0, ['Specialty flavour charge', `+$${SPECIALTY_FLAVOUR_CENTS / 100} on the applicable cake price`]);
  // Gallery photographs the customer chose as inspiration: stable ids, each with its public photograph so the owner can see exactly which.
  const base = config.site && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(config.site) ? config.site : '';
  const picked = Array.isArray(p.creationIds) ? p.creationIds.filter((x): x is string => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x)) : [];
  const photoUrl = (id: string) => base + (id === 'vintage-piped-castle' ? '/media/video/vintage-piped-castle-poster.webp' : `/media/img/${id}-800.webp`);
  rows.push(['Selected website photographs', picked.length ? picked.map((id, i) => `${i + 1}. ${id}${base ? ' ' + photoUrl(id) : ''}`).join('\n') : 'None']);
  const when = new Date(d.createdAt).toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'medium', timeStyle: 'short' }) + ' Chicago time';
  const text = ['New Cake Enquiry', '', ...rows.map(([k, v]) => `${k}: ${v}`), '',
    link ? `View complete enquiry and inspiration pictures:\n${link}` : 'View the complete enquiry and pictures in the private owner dashboard.', '',
    `Enquiry reference: ${reference}`, `Submitted at: ${when}`].join('\n');
  const html = `<div style="font:16px/1.5 system-ui,sans-serif;max-width:560px;margin:0 auto;padding:16px;color:#1a1a1a"><h1 style="font-size:22px;margin:0 0 16px">New Cake Enquiry</h1>`
    + rows.map(([k, v]) => `<p style="margin:0 0 12px"><strong>${esc(k)}</strong><br>${esc(v).replace(/\n/g, '<br>')}</p>`).join('')
    + (link ? `<p style="margin:20px 0"><a href="${esc(link)}" style="display:inline-block;padding:12px 20px;background:#0E1711;color:#ffffff;border-radius:999px;text-decoration:none">View complete enquiry and pictures</a></p>` : '')
    + `<p style="color:#666;font-size:14px;margin:0">Enquiry reference: ${esc(reference)}<br>Submitted at: ${esc(when)}</p></div>`;
  return { subject: `New Cake Enquiry — Cakeopedia Austin | ${reference}`, text, html };
}
export function notificationSnapshot(config: Config, role: 'owner' | 'customer', reference: string, contact: Contact, detail?: EnquiryDetail): Snapshot {
  if (!/^CK-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(reference)) throw Error('Invalid notification reference');
  if (role === 'customer' && contact.kind !== 'email') return { kind: 'skip', reason: 'non_email_contact' };
  const from = address(config.from);
  const to = [address(role === 'owner' ? config.owner : contact.value)];
  if (role === 'owner' && detail) {
    const { subject, text, html } = ownerMessage(config, reference, contact, detail);
    const rich = JSON.stringify({ from, to, subject, text, html });
    // Preserve every submitted field and the dashboard link even when HTML escaping
    // or multibyte text would exceed the immutable snapshot/transport byte limit.
    const payload = new TextEncoder().encode(rich).byteLength <= 16_384
      ? rich : JSON.stringify({ from, to, subject, text });
    return { kind: 'send', payload };
  }
  const subject = role === 'owner' ? 'New Cakeopedia enquiry' : 'Your Cakeopedia enquiry';
  const text = role === 'owner'
    ? `A new enquiry has been received. Reference: ${reference}. Review it in the private owner dashboard.`
    : `Thank you for your enquiry. Reference: ${reference}. This is not an order confirmation. Your design, price and availability must be agreed personally.`;
  return { kind: 'send', payload: JSON.stringify({ from, to, subject, text }) };
}
