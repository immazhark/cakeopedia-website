import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate } from '../worker/contract.ts';
import { creationSlugs } from '../worker/creation-slugs.ts';
import { blankState, buildPayload, canEnter, draftWithDesign, firstInvalidStep, restoreDraft, serializeDraft, validateStep, type WizardState } from '../src/scripts/wizard-logic.ts';
import { createStore, parseSaved } from '../src/scripts/storage.ts';

const TODAY = '2026-12-01';
const valid = (over: Partial<WizardState> = {}): WizardState => ({ ...blankState(), sel: ['blush-roses'], occasion: 'Birthday', date: '2027-01-15', name: 'Test Person', contact: 'test@example.com', ack: true, ...over });
const SID = '3f2b8c1e-7a4d-4e5b-9c6a-1d2e3f4a5b6c';

test('F1: a step can only be entered when every earlier step is valid', () => {
  const s = blankState();
  assert.equal(canEnter(s, 1, TODAY), true);
  assert.equal(canEnter(s, 2, TODAY), false, 'step 2 needs a style');
  assert.equal(canEnter(s, 4, TODAY), false, 'Edit/URL cannot jump 1 -> 4');
  const ok = valid();
  assert.equal(canEnter(ok, 4, TODAY), true);
  assert.equal(canEnter({ ...ok, occasion: '' }, 4, TODAY), false);
});

test('F2: a restored draft can never reach a later step than its first invalid step', () => {
  const raw = JSON.stringify({ step: 3, sel: [], other: false, occasion: 'Birthday', date: '2027-01-15' });
  assert.equal(restoreDraft(raw, blankState(), TODAY).step, 1, 'no style chosen, so back to step 1');
  const half = JSON.stringify({ step: 3, sel: ['blush-gold'], occasion: '', date: '' });
  assert.equal(restoreDraft(half, blankState(), TODAY).step, 2);
  const full = JSON.stringify({ step: 4, sel: ['blush-gold'], occasion: 'Birthday', date: '2027-01-15', notsure: true });
  assert.equal(restoreDraft(full, blankState(), TODAY).step, 3, 'restored step is capped at 3');
});

test('F2: restored drafts are re-validated: unknown ids, past dates, junk and malformed JSON are dropped', () => {
  const s = restoreDraft(JSON.stringify({ sel: ['nope', 'blush-gold', 7], occasion: '<script>', date: '2020-01-01', guests: -4, notsure: false, step: 'x' }), blankState(), TODAY);
  assert.deepEqual(s.sel, ['blush-gold']);
  assert.equal(s.occasion, '');
  assert.equal(s.date, '');
  assert.equal(s.notsure, true);
  assert.equal(s.step, 1);
  for (const bad of ['{', 'null', '[]', '"x"', '42', null]) assert.deepEqual(restoreDraft(bad, blankState(), TODAY), blankState());
});

test('privacy: the draft never contains notes, photos, name, contact or consent', () => {
  const stored = serializeDraft(valid({ notes: 'allergic to nuts', name: 'Real Name', contact: 'a@b.co' }));
  assert.doesNotMatch(stored, /allergic|Real Name|a@b\.co|ack|photos|notes|contact|name/);
});

test('full-payload validation: send is blocked on any invalid required step, and step 3 only bounds photos', () => {
  assert.equal(firstInvalidStep(valid(), TODAY), null);
  assert.equal(firstInvalidStep(valid({ sel: [] }), TODAY), 1);
  assert.equal(firstInvalidStep(valid({ date: '' }), TODAY), 2);
  assert.equal(firstInvalidStep(valid({ photos: 4 }), TODAY), 3);
  assert.equal(firstInvalidStep(valid({ contact: 'not-an-email' }), TODAY), 4);
  assert.equal(firstInvalidStep(valid({ ack: false }), TODAY), 4);
  assert.deepEqual(Object.keys(validateStep(valid({ date: '2025-01-01' }), 2, TODAY)), ['date']);
});

test('optional fields are validated when supplied', () => {
  assert.ok(validateStep(valid({ budget: '12.5' }), 2, TODAY).budget);
  assert.ok(validateStep(valid({ addons: 'a,b,c,d,e,f,g,h,i' }), 2, TODAY).addons);
  assert.ok(validateStep(valid({ notsure: false, guests: 0 }), 2, TODAY).guests);
  assert.ok(validateStep(valid({ notes: 'x'.repeat(2001) }), 2, TODAY).notes);
  assert.deepEqual(validateStep(valid({ budget: '250', size: '6 inch', addons: 'topper, extra flowers' }), 2, TODAY), {});
});

test('contact validation matches the Worker for each contact route', () => {
  for (const [kind, ok, bad] of [['email', 'a@b.co', 'a@b'], ['phone', '(512) 555-0100', '12345'], ['instagram', '@cake.opedia', 'no spaces']] as const) {
    assert.equal(validateStep(valid({ kind, contact: ok }), 4, TODAY).contact, undefined, `${kind} ok`);
    assert.ok(validateStep(valid({ kind, contact: bad }), 4, TODAY).contact, `${kind} bad`);
  }
});

test('the payload built from a valid wizard is accepted by the real Worker validator', () => {
  const s = valid({ sel: ['blush-gold', 'red-roses'], other: true, notes: 'Pink please', size: '6 inch', flavour: 'Rasmalai', addons: 'topper, flowers', budget: '200', notsure: false, guests: 12, fulfilment: 'pickup', creation: 'blush-rose-marble' });
  const { enquiry } = validate(buildPayload(s, SID, [], 'tok'), creationSlugs);
  assert.equal(enquiry.servings, 12);
  assert.equal(enquiry.budgetCents, 20000);
  assert.deepEqual(enquiry.creationIds, ['blush-rose-marble']);
  assert.match(enquiry.notes!, /^Designs I like: Blush and gold leaf, Red roses\.\n\nPink please$/);
  const undecided = buildPayload(valid({ undecided: true, date: '' }), SID, [], 'tok');
  assert.equal(validate(undecided, creationSlugs).enquiry.dateUndecided, true);
});

test('"Enquire about this design" keeps earlier choices, adds the design once and lands on step 2', () => {
  const first = draftWithDesign(null, 'blush-gold');
  const again = restoreDraft(draftWithDesign(first, 'blush-gold'), blankState(), TODAY);
  assert.deepEqual(again.sel, ['blush-gold']);
  assert.equal(draftWithDesign(null, 'not-a-design').includes('not-a-design'), false);
  assert.equal(JSON.parse(first).step, 2);
});

test('storage falls back to memory when the browser blocks it, and saved ids are sanitised', () => {
  const blocked = createStore(() => { throw new Error('blocked'); });
  blocked.set('k', 'v'); assert.equal(blocked.get('k'), 'v'); blocked.del('k'); assert.equal(blocked.get('k'), null);
  const known = (id: string) => id === 'a' || id === 'b';
  assert.deepEqual(parseSaved('["a","b","a","zzz",3]', known), ['a', 'b']);
  assert.deepEqual(parseSaved('{', known), []);
  assert.deepEqual(parseSaved(null, known), []);
});
