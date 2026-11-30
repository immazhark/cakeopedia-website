import assert from 'node:assert/strict';
import { test } from 'node:test';
import { notificationSnapshot } from '../worker/notification-snapshot.ts';
const config = { from: 'sender@example.invalid', owner: 'owner@example.invalid' };
const reference = 'CK-12345678-1234-4234-8234-123456789abc';
const email = { kind: 'email', value: 'customer@example.invalid' } as const;

test('owner alert contains only reference, never customer contact details', () => {
  const result = notificationSnapshot(config, 'owner', reference, email);
  assert.equal(result.kind, 'send');
  if (result.kind !== 'send') return;
  const payload = JSON.parse(result.payload);
  assert.deepEqual(payload.to, [config.owner]);
  assert.ok(payload.text.includes(reference));
  assert.ok(!result.payload.includes(email.value));
});
test('customer acknowledgement is not an order confirmation', () => {
  const result = notificationSnapshot(config, 'customer', reference, email);
  assert.equal(result.kind, 'send');
  if (result.kind !== 'send') return;
  assert.deepEqual(JSON.parse(result.payload).to, [email.value]);
  assert.match(JSON.parse(result.payload).text, /not an order confirmation/i);
  assert.equal(result.payload, (notificationSnapshot(config, 'customer', reference, email) as typeof result).payload);
});
test('non-email enquiries never invent an email recipient', () => {
  for (const contact of [{kind:'phone',value:'5550000000'}, {kind:'instagram',value:'sample'}] as const) {
    assert.deepEqual(notificationSnapshot(config, 'customer', reference, contact), {kind:'skip',reason:'non_email_contact'});
    assert.equal(notificationSnapshot(config, 'owner', reference, contact).kind, 'send');
  }
});
test('invalid reference, injected address and missing owner configuration fail closed', () => {
  assert.throws(() => notificationSnapshot(config, 'owner', 'fake\nreference', email));
  assert.throws(() => notificationSnapshot({...config, owner:''}, 'owner', reference, email));
  assert.throws(() => notificationSnapshot(config, 'customer', reference, {...email,value:'a@example.invalid\nb@example.invalid'}));
});

test('owner enquiry email (29 Nov 2026): details in the body, escaped HTML, dashboard link, pictures counted but never attached', () => {
  const detail = { id: '0f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', createdAt: Date.UTC(2026, 11, 1, 18), pictures: 2,
    payload: { name: 'Sam <b>Test</b>', eventDate: '2027-01-15', servings: 20, flavour: 'Rasmalai Cake', theme: 'Pink floral', notes: 'Line one\nLine "two"' } };
  const result = notificationSnapshot({ ...config, site: 'https://cakeopedia.com' }, 'owner', reference, email, detail);
  assert.equal(result.kind, 'send');
  if (result.kind !== 'send') return;
  const p = JSON.parse(result.payload);
  assert.equal(p.subject, `New Cake Enquiry — Cakeopedia Austin | ${reference}`);
  assert.deepEqual(p.to, [config.owner]);
  for (const s of ['Customer name: Sam <b>Test</b>', 'Contact details: email: customer@example.invalid', 'Requested date: 2027-01-15', 'Serving size: 20', 'Flavour: Rasmalai Cake', 'Theme: Pink floral', 'Inspiration pictures: 2', `Enquiry reference: ${reference}`, 'Submitted at: Dec 1, 2026', `https://cakeopedia.com/admin/#enquiry=${detail.id}`]) assert.ok(p.text.includes(s), s);
  assert.ok(p.html.includes('Sam &lt;b&gt;Test&lt;/b&gt;') && !p.html.includes('<b>Test'), 'customer text is escaped in HTML');
  assert.ok(!('attachments' in p), 'raw customer images are never attached');
  assert.ok(!/\.(jpe?g|png|webp)|uploads\//i.test(result.payload), 'no picture URL is exposed');
  // Without a configured site the email still carries the details but no link.
  const noLink = notificationSnapshot(config, 'owner', reference, email, detail);
  assert.ok(noLink.kind === 'send' && !JSON.parse(noLink.payload).text.includes('http'));
});


test('maximum-length owner enquiry details fit the immutable snapshot and transport byte limits without losing text', () => {
  for (const notes of ['"'.repeat(2000), '&'.repeat(2000), '界'.repeat(2000)]) {
    const detail = { id: '0f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', createdAt: Date.UTC(2026, 11, 1, 18), pictures: 3,
      payload: { name: '界'.repeat(100), eventDate: '2027-01-15', servings: 10000, flavour: '界'.repeat(100), theme: '界'.repeat(300), notes } };
    const result = notificationSnapshot({ ...config, site: 'https://cakeopedia.com' }, 'owner', reference, email, detail);
    assert.equal(result.kind, 'send');
    if (result.kind !== 'send') return;
    assert.ok(new TextEncoder().encode(result.payload).byteLength <= 16384, 'snapshot and transport cap');
    const p = JSON.parse(result.payload);
    assert.ok(p.text.includes(notes), 'all customer comments retained');
    assert.ok(p.text.includes(detail.payload.theme), 'all theme text retained');
    assert.ok(p.text.includes('/admin/#enquiry=' + detail.id));
    assert.deepEqual(p.to, [config.owner]);
    assert.ok(!('attachments' in p));
  }
});
