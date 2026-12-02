import test from 'node:test';
import assert from 'node:assert/strict';
import { specialtySurchargeCents, isSpecialtyFlavour, SPECIALTY_FLAVOUR_CENTS, SPECIALTY_NOTE } from '../src/data/pricing.ts';
import { defaultCatalogue } from '../src/data/catalogue.ts';
import { fulfilment } from '../src/data/business.ts';
import { validate, InvalidInput } from '../worker/contract.ts';
import { notificationSnapshot } from '../worker/notification-snapshot.ts';
import { buildPayload, blankState } from '../src/scripts/wizard-logic.ts';

// Owner amendments, 2 Dec 2026: specialty flavours, combined inspiration limit, pickup wording.
test('exactly Rasmalai and Lemon Blueberry carry the $15 specialty charge; nothing else does', () => {
  assert.equal(SPECIALTY_FLAVOUR_CENTS, 1500);
  const specialty = defaultCatalogue.flavours.filter((f) => isSpecialtyFlavour(f.name)).map((f) => f.name).sort();
  assert.deepEqual(specialty, ['Lemon Blueberry', 'Rasmalai']);
  for (const f of defaultCatalogue.flavours) assert.equal(specialtySurchargeCents(f.name), specialty.includes(f.name) ? 1500 : 0, f.name);
  assert.equal(specialtySurchargeCents('Rasmalai Cake'), 1500, 'legacy catalogue names still classify');
  assert.equal(specialtySurchargeCents('Not sure yet'), 0);
  assert.equal(specialtySurchargeCents('Rasmalai +$1000'), 0, 'a client-supplied string cannot change the amount');
  assert.equal(SPECIALTY_NOTE, 'Specialty flavours are available for an additional $15 on the applicable cake price.');
});

test('pickup wording is the owner-confirmed text and invents no address, fee or day', () => {
  assert.equal(fulfilment.pickup, 'Pickup is from the Tech Ridge area in North Austin, 11 AM–4 PM. A 30-minute pickup window is provided. If you are running late, please let us know.');
  assert.doesNotMatch(fulfilment.pickup, /fee|\$|weekend|address|delivery/i);
});

const base = { submissionId: crypto.randomUUID(), name: 'Sam', contact: { kind: 'email', value: 'a@example.invalid' }, dateUndecided: false, eventDate: '2028-02-29', servings: 12, flavour: 'Rasmalai', theme: 'x', privacyAck: true, botToken: 't' };
const allowed = new Set(['blush-rose-marble', 'crimson-cascade', 'pink-rose-crown', 'polka-dot-roses']);
const file = () => crypto.randomUUID();

test('website-selected references share the three-picture limit with uploads and accept only known ids', () => {
  assert.deepEqual(validate({ ...base, creationIds: ['crimson-cascade', 'blush-rose-marble', 'pink-rose-crown'] }, allowed).enquiry.creationIds, ['blush-rose-marble', 'crimson-cascade', 'pink-rose-crown']);
  assert.throws(() => validate({ ...base, creationIds: [...allowed] }, allowed), InvalidInput, 'four references');
  assert.throws(() => validate({ ...base, creationIds: ['a', 'b'].map(() => 'crimson-cascade').concat('pink-rose-crown'), attachmentIds: [file(), file()] }, allowed), InvalidInput, '2 distinct refs + 2 uploads');
  assert.doesNotThrow(() => validate({ ...base, creationIds: ['crimson-cascade', 'pink-rose-crown'], attachmentIds: [file()] }, allowed));
  assert.doesNotThrow(() => validate({ ...base, creationIds: ['crimson-cascade', 'crimson-cascade'], attachmentIds: [file(), file()] }, allowed), 'duplicates collapse');
  for (const bad of ['https://evil.example/x.jpg', '../../etc/passwd', 'unknown-id', '/media/img/crimson-cascade-800.webp']) assert.throws(() => validate({ ...base, creationIds: [bad] }, allowed), InvalidInput, bad);
  assert.throws(() => validate({ ...base, creationIds: ['crimson-cascade'], surchargeCents: 0 }, allowed), InvalidInput, 'no client-supplied surcharge field exists');
});

test('the form payload carries gallery ids only when chosen', () => {
  const s = blankState();
  assert.equal('creationIds' in buildPayload(s, 'sid', [], 't'), false);
  assert.deepEqual(buildPayload(s, 'sid', [], 't', ['crimson-cascade']).creationIds, ['crimson-cascade']);
});

const config = { from: 'noreply@example.invalid', owner: 'owner@example.invalid', site: 'https://cakeopedia.com' };
const contact = { kind: 'email', value: 'c@example.invalid' } as const;
const reference = 'CK-0f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11';
function ownerText(payload: Record<string, unknown>) {
  const r = notificationSnapshot(config, 'owner', reference, contact, { id: '0f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', createdAt: Date.UTC(2026, 11, 2, 18), pictures: 0, payload });
  assert.equal(r.kind, 'send'); return r.kind === 'send' ? JSON.parse(r.payload).text as string : '';
}
test('owner email names the selected photographs and the derived specialty charge', () => {
  const t = ownerText({ name: 'Sam', flavour: 'Lemon Blueberry', creationIds: ['crimson-cascade', 'vintage-piped-castle', '../bad'] });
  assert.match(t, /Specialty flavour charge: \+\$15 on the applicable cake price/);
  assert.match(t, /1\. crimson-cascade https:\/\/cakeopedia\.com\/media\/img\/crimson-cascade-800\.webp/);
  assert.match(t, /2\. vintage-piped-castle https:\/\/cakeopedia\.com\/media\/video\/vintage-piped-castle-poster\.webp/);
  assert.doesNotMatch(t, /bad/);
  const plain = ownerText({ name: 'Sam', flavour: 'Vanilla Symphony' });
  assert.doesNotMatch(plain, /Specialty flavour charge/);
  assert.match(plain, /Selected website photographs: None/);
});
