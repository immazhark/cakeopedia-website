import test from 'node:test';
import assert from 'node:assert/strict';
import { blankState, buildPayload, NOT_SURE, publishedFlavourNames, receiptReference, stripControls, validate, type FormState } from '../src/scripts/wizard-logic.ts';
import { validate as workerValidate } from '../worker/contract.ts';

const TODAY = '2026-12-01', FLAVOURS = ['Classic Vanilla', 'Rasmalai Cake'];
const valid = (over: Partial<FormState> = {}): FormState => ({ ...blankState(), date: '2027-01-15', size: '8 inch round', serv: '32', servings: '', flavour: 'Rasmalai Cake', theme: 'Pink floral baby shower', name: 'Test Customer', contact: 'test@example.invalid', ack: true, ...over });

test('a complete simple form has no errors, with or without photos or comments', () => {
  assert.deepEqual(validate(valid(), FLAVOURS, TODAY), {});
  assert.deepEqual(validate(valid({ photos: 3, notes: 'Gold accents' }), FLAVOURS, TODAY), {});
});

test('no cake selection, occasion or technical field is required; "Not sure yet" is a valid flavour', () => {
  assert.deepEqual(validate(valid({ flavour: NOT_SURE }), FLAVOURS, TODAY), {});
  const keys = Object.keys(blankState()).sort();
  assert.deepEqual(keys, ['ack', 'contact', 'date', 'flavour', 'kind', 'name', 'notes', 'photos', 'serv', 'servings', 'size', 'theme']);
});

test('every required answer is reported at once, in page order', () => {
  assert.deepEqual(Object.keys(validate(blankState(), FLAVOURS, TODAY)), ['date', 'size', 'serv', 'flavour', 'theme', 'name', 'contact', 'ack']);
});

test('date: must exist and not be in the past; servings: whole number 1 to 10000; theme and flavour bounded', () => {
  assert.ok(validate(valid({ date: '2026-11-30' }), FLAVOURS, TODAY).date);
  assert.ok(validate(valid({ date: '2027-02-30' }), FLAVOURS, TODAY).date);
  assert.equal(validate(valid({ date: TODAY }), FLAVOURS, TODAY).date, undefined);
  for (const bad of ['0', '-3', '2.5', 'abc', '10001', '']) assert.ok(validate(valid({ serv: 'other', servings: bad }), FLAVOURS, TODAY).servings, bad);
  assert.ok(validate(valid({ flavour: 'Mystery' }), FLAVOURS, TODAY).flavour);
  assert.ok(validate(valid({ theme: 'x'.repeat(301) }), FLAVOURS, TODAY).theme);
  assert.ok(validate(valid({ notes: 'x'.repeat(2001) }), FLAVOURS, TODAY).notes);
  assert.ok(validate(valid({ photos: 4 }), FLAVOURS, TODAY).photos);
});

test('contact formats per method', () => {
  assert.ok(validate(valid({ contact: 'nope' }), FLAVOURS, TODAY).contact);
  assert.equal(validate(valid({ kind: 'phone', contact: '(512) 555-0100' }), FLAVOURS, TODAY).contact, undefined);
  assert.ok(validate(valid({ kind: 'phone', contact: '12' }), FLAVOURS, TODAY).contact);
  assert.equal(validate(valid({ kind: 'instagram', contact: '@cakeopedia.austin' }), FLAVOURS, TODAY).contact, undefined);
});

test('the payload is accepted by the Worker contract and sends no cake selection', () => {
  const p = buildPayload(valid({ notes: '  ' }), '3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', [], 'tok');
  const { enquiry } = workerValidate(p, new Set());
  assert.equal(enquiry.theme, 'Pink floral baby shower');
  assert.equal(enquiry.servings, 32); assert.equal(enquiry.eventDate, '2027-01-15'); assert.equal(enquiry.flavour, 'Rasmalai Cake');
  assert.deepEqual(enquiry.creationIds, []); assert.equal(enquiry.notes, null);
  assert.equal('creationIds' in p, false);
});


test('malformed calendar dates are rejected without throwing during form validation', () => {
  for (const date of ['2027-99-01', '2027-00-00', '2027-04-31']) assert.ok(validate(valid({ date }), FLAVOURS, TODAY).date, date);
});

test('published flavour projection omits paused choices and deduplicates the unsure sentinel', () => {
  assert.deepEqual(publishedFlavourNames({ version: 2, catalogue: { flavours: [
    { name: 'Vanilla', available: true }, { name: 'vanilla', available: true },
    { name: 'Chocolate', available: false }, { name: 'Not sure yet', available: true },
    { name: 'Rasmalai Cake', available: true },
  ] } }), ['Vanilla', 'Rasmalai Cake']);
});
test('malformed, unavailable, or empty projections retain the build-time fallback', () => {
  for (const value of [null, {}, { version: 0 }, { version: 1, catalogue: { flavours: [] } },
    { version: 1, catalogue: { flavours: [{ name: 'Vanilla', available: false }] } },
    { version: 1, catalogue: { flavours: [{ name: 'Vanilla', available: 'true' }] } },
    { version: 1, catalogue: { flavours: [{ name: 'x'.repeat(101), available: true }] } }]) {
    assert.equal(publishedFlavourNames(value), null);
  }
});


test('only a valid receipt from a successful response is accepted', () => {
  const ref='CK-3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11';
  assert.equal(receiptReference({reference:ref}),ref);
  for(const bad of [null,{},[],{reference:'CK-test'},{reference:'CK-'+'-'.repeat(36)},{reference:42},{reference:ref+'x'}]) assert.equal(receiptReference(bad),null);
});

test('stripControls removes characters the Worker rejects but keeps tab and line feed', () => {
  assert.equal(stripControls('a\u000cb\u000bc\u0000d\u007fe\tf\ng'), 'abcde\tf\ng');
});

test('cake size and serving requirement: approved choices, "Not sure", exact guest count; nothing changes silently', () => {
  const ok = (over: Partial<FormState>) => validate(valid(over), FLAVOURS, TODAY);
  assert.deepEqual(ok({ size: '8 inch + 6 inch (two tier)' }), {});
  assert.deepEqual(ok({ size: 'Not sure — please advise', serv: 'not-sure' }), {});
  assert.deepEqual(ok({ serv: 'other', servings: '64' }), {});
  assert.ok(ok({ size: '' }).size); assert.ok(ok({ size: '12 inch round' }).size); assert.ok(ok({ serv: '' }).serv); assert.ok(ok({ serv: '33' }).serv);
  assert.equal(buildPayload(valid({ serv: 'not-sure' }), '3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', [], 't').servings, null);
  assert.equal(buildPayload(valid({ serv: 'other', servings: '64' }), '3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', [], 't').servings, 64);
  const { enquiry } = workerValidate(buildPayload(valid({ size: '7 inch + 5 inch (two tier)', serv: 'not-sure' }), '3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', [], 't'), new Set());
  assert.deepEqual([enquiry.size, enquiry.servings], ['7 inch + 5 inch (two tier)', null]);
  assert.throws(() => workerValidate({ ...buildPayload(valid(), '3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11', [], 't'), size: '8 inch + 7 inch' }, new Set())); // unapproved size
});
